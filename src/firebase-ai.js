import { initializeApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource, Schema } from 'firebase/ai';
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from 'firebase/app-check';
import { safeAiPrompt, validateAiDraft } from './core.js';
import { createDeviceSession } from './device-session.js';

const RUNTIME_CONFIG_KEY = 'claimkit_runtime_firebase_v1';
const envConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  enterpriseKey: import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY,
  v3Key: import.meta.env.VITE_RECAPTCHA_SITE_KEY,
  debugToken: import.meta.env.VITE_APP_CHECK_DEBUG_TOKEN
};

function loadSavedRuntimeConfig() {
  try {
    const raw = globalThis.sessionStorage?.getItem(RUNTIME_CONFIG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const config = { apiKey: '', authDomain: '', projectId: '', appId: '' };
let enterpriseKey = '';
let v3Key = '';
let debugToken = '';
let configEpoch = 0;

function syncResolvedConfig() {
  const rt = loadSavedRuntimeConfig();
  config.apiKey = envConfig.apiKey || rt.apiKey || '';
  config.authDomain = envConfig.authDomain || rt.authDomain || '';
  config.projectId = envConfig.projectId || rt.projectId || '';
  config.appId = envConfig.appId || rt.appId || '';
  enterpriseKey = envConfig.enterpriseKey || rt.enterpriseKey || '';
  v3Key = envConfig.v3Key || rt.v3Key || '';
  debugToken = envConfig.debugToken || rt.debugToken || '';
}
syncResolvedConfig();

export const CLOUD_MODEL = 'gemini-3.5-flash-lite';
const schema = Schema.object({ properties: {
  neutral_caption: Schema.string(),
  visible_observations: Schema.array({ items: Schema.string() }),
  unknowns: Schema.array({ items: Schema.string() }),
  follow_up_questions: Schema.array({ items: Schema.string() })
} });

const models = new Map();
let cloudAppInstance;
let cloudAppCheck;
export function hasBuildFirebaseConfig() { return Boolean(envConfig.apiKey && envConfig.projectId && envConfig.appId); }
export function firebaseReady() { return Boolean(config.apiKey && config.projectId && config.appId); }
export function cloudReady() { return firebaseReady() && Boolean(enterpriseKey || v3Key); }
export function appCheckMode() {
  if (enterpriseKey) return debugToken ? 'reCAPTCHA Enterprise + Debug Token' : 'reCAPTCHA Enterprise';
  if (v3Key) return debugToken ? 'reCAPTCHA v3 + Debug Token' : 'reCAPTCHA v3';
  return 'Not configured';
}

export function applyRuntimeFirebaseConfig(next = {}) {
  const cleaned = {
    apiKey: String(next.apiKey || '').trim(),
    authDomain: String(next.authDomain || '').trim(),
    projectId: String(next.projectId || '').trim(),
    appId: String(next.appId || '').trim(),
    enterpriseKey: String(next.enterpriseKey || '').trim(),
    v3Key: String(next.v3Key || '').trim(),
    debugToken: String(next.debugToken || '').trim()
  };
  globalThis.sessionStorage?.setItem(RUNTIME_CONFIG_KEY, JSON.stringify(cleaned));
  configEpoch += 1;
  models.clear();
  cloudAppInstance = undefined;
  cloudAppCheck = undefined;
  syncResolvedConfig();
  deviceSession = createDeviceSession(() => getModel(InferenceMode.ONLY_ON_DEVICE));
}

export function clearRuntimeFirebaseConfig() {
  globalThis.sessionStorage?.removeItem(RUNTIME_CONFIG_KEY);
  configEpoch += 1;
  models.clear();
  cloudAppInstance = undefined;
  cloudAppCheck = undefined;
  syncResolvedConfig();
  deviceSession = createDeviceSession(() => getModel(InferenceMode.ONLY_ON_DEVICE));
}

export async function probeNativeModelAvailability() {
  const api = globalThis.LanguageModel;
  const expectedOutputs = [{ type: 'text', languages: ['en'] }];
  const expectedInputs = [{ type: 'text', languages: ['en'] }];
  const probe = async (options) => {
    if (!api || typeof api.availability !== 'function') return 'api-missing';
    try { return await api.availability(options); }
    catch (error) { return `error:${error?.name || 'unknown'}`; }
  };
  const text = await probe({ expectedInputs, expectedOutputs });
  const textAndImage = await probe({ expectedInputs: [...expectedInputs, { type: 'image' }], expectedOutputs });
  return {
    secureContext: Boolean(globalThis.isSecureContext),
    supported: Boolean(api),
    text,
    textAndImage,
    appCheck: appCheckMode(),
    firebaseConfigured: firebaseReady(),
    cloudConfigured: cloudReady()
  };
}

function ensureCloudApp() {
  if (cloudAppInstance) return cloudAppInstance;
  if (!cloudReady()) throw new Error('App Check is not configured. Cloud AI is unavailable.');
  if (debugToken && typeof globalThis !== 'undefined') {
    globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  }
  const suffix = configEpoch ? `-${configEpoch}` : '';
  cloudAppInstance = initializeApp(config, `claimkit-cloud${suffix}`);
  const provider = enterpriseKey
    ? new ReCaptchaEnterpriseProvider(enterpriseKey)
    : new ReCaptchaV3Provider(v3Key);
  cloudAppCheck = initializeAppCheck(cloudAppInstance, { provider, isTokenAutoRefreshEnabled: false });
  return cloudAppInstance;
}

function getModel(mode) {
  if (!firebaseReady()) throw new Error('Firebase is not configured. Local evidence capture and export still work.');
  if (models.has(mode)) return models.get(mode);

  // The SDK captures App Check when getAI first creates each app's service.
  // Separate app instances let ONLY_ON_DEVICE run without loading reCAPTCHA,
  // while PREFER_ON_DEVICE and ONLY_IN_CLOUD share the App Check-attested app.
  const onDeviceOnly = mode === InferenceMode.ONLY_ON_DEVICE;
  const suffix = configEpoch ? `-${configEpoch}` : '';
  const app = onDeviceOnly ? initializeApp(config, `claimkit-device${suffix}`) : ensureCloudApp();

  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const onDeviceParams = {
    createOptions: {
      expectedInputs: onDeviceOnly
        ? [{ type: 'text', languages: ['en'] }, { type: 'image' }]
        : [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }]
    },
    promptOptions: { responseConstraint: schema.toJSON() }
  };
  const inCloudParams = {
    model: CLOUD_MODEL,
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema }
  };
  const options = onDeviceOnly
    ? { mode, onDeviceParams }
    : mode === InferenceMode.PREFER_ON_DEVICE
      ? { mode: InferenceMode.PREFER_ON_DEVICE, onDeviceParams, inCloudParams }
      : { mode, inCloudParams };
  const model = getGenerativeModel(ai, options);
  models.set(mode, model);
  return model;
}

let deviceSession = createDeviceSession(() => getModel(InferenceMode.ONLY_ON_DEVICE));
export const deviceReady = () => deviceSession.isReady();
export async function initializeOnDevice(progress = () => {}) { await deviceSession.prepare(progress); }

async function fileToPart(file) {
  if (!['image/jpeg', 'image/png'].includes(file.type)) throw new Error('ONLY_ON_DEVICE image input supports JPEG and PNG only.');
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return { type: 'inlineData', inlineData: { data, mimeType: file.type } };
}

function readDraft(result, expectedSource) {
  const { inferenceSource } = result.response;
  if (expectedSource && inferenceSource && inferenceSource !== expectedSource) {
    throw new Error('The SDK reported an unexpected inference source.');
  }
  const draft = JSON.parse(result.response.text());
  if (!draft || typeof draft.neutral_caption !== 'string' || !draft.neutral_caption.trim() ||
      !['visible_observations', 'unknowns', 'follow_up_questions'].every(key =>
        Array.isArray(draft[key]) && draft[key].every(item => typeof item === 'string'))) {
    throw new Error('The AI response did not contain a complete evidence draft.');
  }
  return { draft: validateAiDraft(draft), inferenceSource: inferenceSource || 'not-reported-by-sdk' };
}

export async function draftOnDevice(context, imageFile) {
  const model = deviceSession.requireModel();
  const prompt = safeAiPrompt(context);
  const result = await model.generateContent(imageFile ? [prompt, await fileToPart(imageFile)] : prompt);
  return { ...readDraft(result, InferenceSource.ON_DEVICE), requestedMode: 'ONLY_ON_DEVICE', note: 'Firebase AI Logic call completed in ONLY_ON_DEVICE mode; no cloud fallback is permitted.' };
}

export async function draftCloudWithConsent({ userDescription, fileName }) {
  // The UI requires consent. The integration also limits the fields leaving the browser.
  const model = getModel(InferenceMode.ONLY_IN_CLOUD);
  try { await getToken(cloudAppCheck, false); }
  catch { throw new Error('App Check could not verify this app. The evidence draft request was not sent.'); }
  const result = await model.generateContent(safeAiPrompt({ userDescription, fileName }));
  return { ...readDraft(result, InferenceSource.IN_CLOUD), requestedMode: 'ONLY_IN_CLOUD', note: 'Firebase AI Logic call completed in ONLY_IN_CLOUD mode after explicit user consent.' };
}

export async function draftHybridPreferOnDevice({ context, imageFile, onCloudConsent }) {
  // Privacy-guarded hybrid routing: attempt isolated on-device multimodal first when ready;
  // otherwise invoke Firebase AI Logic native InferenceMode.PREFER_ON_DEVICE on sanitized text
  // strictly after explicit two-field user consent and Firebase App Check verification.
  if (deviceReady() && imageFile) {
    const onDeviceResult = await draftOnDevice(context, imageFile);
    return { ...onDeviceResult, hybridRoute: 'on_device_primary' };
  }
  if (!cloudReady()) {
    throw new Error('On-device model is not initialized and cloud App Check is not configured.');
  }
  if (typeof onCloudConsent !== 'function' || !onCloudConsent()) {
    throw new Error('Hybrid cloud fallback declined by user. No data left this device.');
  }
  const model = getModel(InferenceMode.PREFER_ON_DEVICE);
  try { await getToken(cloudAppCheck, false); }
  catch { throw new Error('App Check could not verify this app. The evidence draft request was not sent.'); }
  const userDescription = context?.userDescription || '';
  const fileName = context?.fileName || '(empty filename)';
  const result = await model.generateContent(safeAiPrompt({ userDescription, fileName }));
  const parsed = readDraft(result, null);
  return {
    ...parsed,
    requestedMode: 'PREFER_ON_DEVICE',
    hybridRoute: parsed.inferenceSource === InferenceSource.ON_DEVICE ? 'prefer_on_device_local' : 'cloud_text_fallback_with_consent',
    note: 'Firebase AI Logic call completed in PREFER_ON_DEVICE hybrid mode with App Check and explicit two-field text consent.'
  };
}
