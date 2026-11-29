"""Check an unmodified Chrome Prompt API and run ClaimKit with a preinstalled model."""

import argparse
import json
import shutil
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def run(context, origin, fixture):
    external_attempts = set()

    def local_only(route):
        url = urlsplit(route.request.url)
        if route.request.url.startswith((origin + '/', 'blob:' + origin + '/')):
            route.continue_()
        else:
            external_attempts.add(url.hostname or url.scheme)
            route.abort()

    context.route('**/*', local_only)
    page = context.new_page()
    page.on('dialog', lambda dialog: dialog.dismiss())
    page.goto(origin)
    expect(page.locator('#activity')).to_contain_text('Local evidence workspace initialized')
    evidence = page.evaluate(r"""async () => {
      const api = globalThis.LanguageModel;
      const expectedOutputs = [{type: 'text', languages: ['en']}];
      const expectedInputs = [{type: 'text', languages: ['en']}];
      const availability = async options => {
        if (!api) return 'api-missing';
        try { return await api.availability(options); }
        catch (error) { return `error:${error.name}`; }
      };
      const versions = await navigator.userAgentData?.getHighEntropyValues(['fullVersionList']);
      return {
        secure_context: isSecureContext,
        chrome: versions?.fullVersionList?.find(value => value.brand === 'Google Chrome')?.version
          ?? navigator.userAgent.match(/Chrome\/([\d.]+)/)?.[1] ?? null,
        text: await availability({expectedInputs, expectedOutputs}),
        text_and_image: await availability({expectedInputs: [...expectedInputs, {type: 'image'}], expectedOutputs})
      };
    }""")
    evidence['status'] = 'native-model-not-ready'
    evidence['product_inference_completed'] = False
    if evidence['text_and_image'] == 'available':
        evidence['status'] = 'native-model-ready'
        if fixture:
            expect(page.locator('#offline-state')).to_contain_text('READY')
            expect(page.locator('#init-device')).to_be_enabled()
            expect(page.locator('#cloud-ai')).to_be_disabled()
            page.locator('#photo-input').set_input_files(fixture)
            expect(page.locator('#activity')).to_contain_text('1 original file(s) saved')
            context.set_offline(True)
            expect(page.locator('#privacy-state')).to_contain_text('Offline · local capture available')
            page.locator('#init-device').click()
            expect(page.locator('#local-ai')).to_be_enabled(timeout=90_000)
            page.locator('#local-ai').click()
            expect(page.locator('#ai-output')).to_contain_text('"inferenceSource": "on_device"', timeout=120_000)
            draft = json.loads(page.locator('#ai-output').text_content())
            assert draft['requestedMode'] == 'ONLY_ON_DEVICE'
            assert set(draft['draft']) == {'neutral_caption', 'visible_observations', 'unknowns', 'follow_up_questions'}
            evidence.update(status='passed', product_inference_completed=True, draft=draft['draft'])
    evidence['external_page_attempt_hosts'] = sorted(external_attempts)
    assert not external_attempts, evidence
    return evidence


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', type=Path, required=True, help='ClaimKit static build served locally')
    parser.add_argument('--fixture', type=Path, help='Synthetic PNG or JPEG for an offline product test')
    parser.add_argument('--test-profile', type=Path, help='Dedicated Chrome user-data directory with no sign-in')
    parser.add_argument('--headed', action='store_true', help='Use normal windowed Chrome for this probe')
    args = parser.parse_args()
    if not (args.site / 'index.html').is_file() or (args.fixture and not args.fixture.is_file()):
        parser.error('Site build and optional synthetic fixture must exist.')
    if args.fixture and not args.test_profile:
        parser.error('A reusable, signed-out test profile is required for the inference run.')
    with tempfile.TemporaryDirectory(prefix='claimkit-nano-probe-') as temporary:
        profile = (args.test_profile or Path(temporary)).resolve()
        if not profile.is_dir():
            parser.error('Create and prepare the dedicated test profile first.')
        handler = partial(QuietHandler, directory=args.site.resolve())
        with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                context = playwright.chromium.launch_persistent_context(
                    str(profile), channel='chrome', headless=not args.headed, chromium_sandbox=True
                )
                try:
                    evidence = run(context, f'http://127.0.0.1:{server.server_port}', args.fixture)
                finally:
                    context.close()
                evidence['profile_available_bytes'] = shutil.disk_usage(profile).free
                evidence['disposable_profile'] = args.test_profile is None
                evidence['headless'] = not args.headed
                print(json.dumps(evidence, indent=2, ensure_ascii=False))
                if evidence['status'] == 'native-model-not-ready':
                    return 2
            finally:
                server.shutdown()
                worker.join()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
