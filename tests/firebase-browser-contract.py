"""Verify the Firebase SDK wiring in Chrome with external requests intercepted."""
import argparse
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


DRAFT = {"neutral_caption": "Synthetic water mark.", "visible_observations": ["Water mark"],
         "unknowns": ["Cause"], "follow_up_questions": []}
FIELDS = set(DRAFT)
APP_CHECK_FIXTURE = "synthetic-appcheck-for-sdk-wiring-only"
RECAPTCHA = """
window.grecaptcha = { enterprise: {
  ready(callback) { callback(); },
  render(_container, options) { this.options = options; return 7; },
  async execute(_widgetId) {
    this.options.callback();
    return 'synthetic-captcha-fixture';
  }
} };
"""


def run_case(browser, origin, fixture, attest):
    events = []
    with browser.new_context() as context:
        context.add_init_script(script=f"""
          window.claimkitPromptCalls = [];
          Object.defineProperty(window, 'LanguageModel', {{ value: {{
            async availability() {{ return 'available'; }},
            async create() {{
              return {{
                async prompt(messages, options) {{
                  window.claimkitPromptCalls.push({{
                    imageWidth: messages[0].content.find(part => part.type === 'image').value.width,
                    fields: options.responseConstraint.required
                  }});
                  return JSON.stringify({json.dumps(DRAFT)});
                }},
                destroy() {{}}
              }};
            }}
          }} }});
        """)

        def intercept(route):
            request = route.request
            url = urlsplit(request.url)
            if request.url.startswith((origin + '/', 'blob:' + origin + '/')):
                route.continue_()
                return
            if url.netloc == 'www.google.com' and url.path == '/recaptcha/enterprise.js':
                events.append('recaptcha')
                route.fulfill(content_type='application/javascript', body=RECAPTCHA)
                return
            if url.netloc == 'content-firebaseappcheck.googleapis.com' and url.path.endswith(':exchangeRecaptchaEnterpriseToken'):
                events.append('app-check')
                route.fulfill(status=200 if attest else 403, headers={'access-control-allow-origin': '*'},
                              json={'token': APP_CHECK_FIXTURE, 'ttl': '3600s'} if attest else {})
                return
            if url.netloc == 'firebasevertexai.googleapis.com' and url.path.endswith(':generateContent'):
                events.append('generation')
                assert attest
                assert 'gemini-3.5-flash-lite' in url.path
                assert request.header_value('x-firebase-appcheck') == APP_CHECK_FIXTURE
                data = request.post_data_json
                config = data['generationConfig']
                assert config['responseMimeType'] == 'application/json'
                assert set(config['responseSchema']['required']) == FIELDS
                parts = data['contents'][0]['parts']
                assert len(parts) == 1 and set(parts[0]) == {'text'}
                assert fixture.name in parts[0]['text']
                assert 'private case notes' not in parts[0]['text']
                payload = {'candidates': [{'content': {'role': 'model',
                           'parts': [{'text': json.dumps(DRAFT)}]}, 'finishReason': 'STOP'}]}
                route.fulfill(headers={'access-control-allow-origin': '*'}, json=payload)
                return
            events.append(f'unexpected origin: {url.netloc}')
            route.abort()

        context.route('**/*', intercept)
        page = context.new_page()
        page.goto(origin)
        expect(page.locator('#activity')).to_contain_text('Local evidence workspace initialized')
        page.locator('#case-notes').fill('private case notes')
        page.locator('#photo-input').set_input_files(fixture)
        expect(page.locator('#activity')).to_contain_text('1 original file(s) saved')
        page.locator('#init-device').click()
        page.locator('#local-ai').click()
        expect(page.locator('#ai-output')).to_contain_text('"inferenceSource": "on_device"')
        calls = page.evaluate('window.claimkitPromptCalls')
        assert len(calls) == 1 and calls[0]['imageWidth'] == 640 and set(calls[0]['fields']) == FIELDS
        assert events == []
        page.once('dialog', lambda dialog: dialog.dismiss())
        page.locator('#cloud-ai').click()
        assert events == []
        page.once('dialog', lambda dialog: dialog.accept())
        page.locator('#cloud-ai').click()
        try:
            if attest:
                expect(page.locator('#ai-output')).to_contain_text('"inferenceSource": "in_cloud"')
                assert events == ['recaptcha', 'app-check', 'generation'], events
            else:
                expect(page.locator('#activity')).to_contain_text('App Check could not verify this app')
                assert events == ['recaptcha', 'app-check'], events
        except AssertionError as error:
            raise AssertionError(f'Observed {events}. Page activity: {page.locator("#activity").inner_text()}') from error
        return events


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', type=Path, required=True)
    parser.add_argument('--fixture', type=Path, required=True)
    args = parser.parse_args()
    handler = partial(QuietHandler, directory=args.site)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            origin = f'http://127.0.0.1:{server.server_port}'
            browser = playwright.chromium.launch(channel='chrome', headless=True)
            success = run_case(browser, origin, args.fixture, True)
            rejected = run_case(browser, origin, args.fixture, False)
            print(json.dumps({'status': 'passed', 'chrome': browser.version,
                              'device_prompt_test_double': True, 'live_provider_requests': 0,
                              'successful_test_response_requests': success,
                              'failed_app_check_requests': rejected,
                              'device_and_cancelled_consent_requests': []}, indent=2))
            browser.close()
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
