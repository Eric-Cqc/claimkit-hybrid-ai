"""Check an A-to-B offline upgrade against a temporary Firebase Hosting emulator."""

import argparse
import json
import shutil
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright


def manifest(site):
    return json.loads((site / 'precache-manifest.json').read_text())


def install_from(source, target):
    # The target is the isolated emulator's built dist directory.
    shutil.copytree(source, target, dirs_exist_ok=True)


def check_headers(origin, manifest_a):
    headers = {}
    for path in ('/', '/index.html', '/sw.js', '/precache-manifest.json', '/manifest.webmanifest'):
        with urlopen(origin + path, timeout=5) as response:
            assert response.getheader('Cache-Control') == 'no-cache', path
            headers[path] = response.getheader('Cache-Control')
    for path in manifest_a['assets']:
        if path.startswith('/assets/'):
            with urlopen(origin + path, timeout=5) as response:
                assert response.getheader('Cache-Control') == 'public, max-age=31536000, immutable', path
                headers[path] = response.getheader('Cache-Control')
    return headers


def check_release(origin, dist, release_b):
    manifest_a, manifest_b = manifest(dist), manifest(release_b)
    cache_a, cache_b = [f"claimkit-shell-{m['buildId']}" for m in (manifest_a, manifest_b)]
    assert cache_a != cache_b
    assert (dist / 'sw.js').read_bytes() != (release_b / 'sw.js').read_bytes()
    title_b = 'ClaimKit — Evidence, in your hands – revision B'
    case_title = 'Synthetic home incident survives an offline update'
    mismatched_manifest = (dist / 'precache-manifest.json').read_bytes()
    headers = check_headers(origin, manifest_a)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        context = browser.new_context()
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/') else route.abort())
        page = context.new_page()
        page.goto(origin)
        expect(page.locator('#offline-state')).to_have_text('Offline availability: READY', timeout=15000)
        page.wait_for_function('name => caches.has(name)', arg=cache_a)
        title_a = page.title()
        assert title_a != title_b
        page.locator('#case-title').fill(case_title)
        page.reload()
        expect(page.locator('#case-title')).to_have_value(case_title)

        # Deliberately serve B's worker with A's manifest, as during a bad release.
        install_from(release_b, dist)
        (dist / 'precache-manifest.json').write_bytes(mismatched_manifest)
        result = page.evaluate('''async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            const outcome = new Promise(resolve => {
                registration.addEventListener('updatefound', () => {
                    const worker = registration.installing;
                    worker.addEventListener('statechange', () => {
                        if (['redundant', 'activated'].includes(worker.state)) resolve(worker.state);
                    });
                }, {once: true});
                setTimeout(() => resolve('timed out'), 8000);
            });
            await registration.update();
            return outcome;
        }''')
        assert result == 'redundant', result
        assert page.evaluate('name => caches.has(name)', cache_a)
        assert not page.evaluate('name => caches.has(name)', cache_b)
        context.set_offline(True)
        page.reload()
        expect(page).to_have_title(title_a)
        expect(page.locator('#case-title')).to_have_value(case_title)

        install_from(release_b, dist)
        context.set_offline(False)
        page.reload()
        expect(page).to_have_title(title_b)
        page.wait_for_function('''expected => {
            if (window.claimkitReleaseUnderTest === expected) return true;
            if (!window.claimkitReadinessPending && navigator.serviceWorker.controller) {
                window.claimkitReadinessPending = true;
                const channel = new MessageChannel();
                channel.port1.onmessage = ({data}) => {
                    window.claimkitReleaseUnderTest = data.ready ? data.buildId : '';
                };
                setTimeout(() => { channel.port1.close(); window.claimkitReadinessPending = false; }, 200);
                navigator.serviceWorker.controller.postMessage({type:'CHECK_OFFLINE_READY'}, [channel.port2]);
            }
            return false;
        }''', arg=manifest_b['buildId'], timeout=15000)
        assert page.evaluate('name => caches.has(name)', cache_b)
        assert not page.evaluate('name => caches.has(name)', cache_a)
        context.set_offline(True)
        page.reload()
        expect(page).to_have_title(title_b)
        expect(page.locator('#case-title')).to_have_value(case_title)
        version = browser.version
        browser.close()

    return {'chrome': version, 'release_a': manifest_a['buildId'], 'release_b': manifest_b['buildId'],
            'http_cache_headers': headers, 'failed_update_state': result,
            'offline_a_after_failure': True, 'offline_b_after_upgrade': True, 'incident_retained': True}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', default='http://127.0.0.1:5083')
    parser.add_argument('--dist', type=Path, required=True, help='temporary emulator public directory containing release A')
    parser.add_argument('--release-b', type=Path, required=True, help='new build, with the test title marker')
    args = parser.parse_args()
    assert args.dist.resolve().is_relative_to(Path('/tmp').resolve()), 'Use a temporary emulator workspace.'
    print(json.dumps(check_release(args.origin, args.dist, args.release_b), indent=2))
