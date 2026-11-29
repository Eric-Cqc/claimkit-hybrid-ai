import { initializeApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource, Schema } from 'firebase/ai';
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from 'firebase/app-check';
import { safeAiPrompt, validateAiDraft } from './core.js';
import { createDeviceSession } from './device-session.js';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
const enterpriseKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY;
const v3Key = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
const debugToken = import.meta.env.VITE_APP_CHECK_DEBUG_TOKEN;
export const CLOUD_MODEL = 'gemini-3.5-flash-lite';
const schema = Schema.object({ properties: {
  neutral_caption: Schema.string(),
  visible_observations: Schema.array({ items: Schema.string() }),
  unknowns: Schema.array({ items: Schema.string() }),
  follow_up_questions: Schema.array({ items: Schema.string() })
} });

const models = new Map();
let cloudAppCheck;
export function firebaseReady() { return Boolean(config.apiKey && config.projectId && config.appId); }
export function cloudReady() { return firebaseReady() && Boolean(enterpriseKey || v3Key); }
export function appCheckMode() {
  if (enterpriseKey) return debugToken ? 'reCAPTCHA Enterprise + Debug Token' : 'reCAPTCHA Enterprise';
  if (v3Key) return debugToken ? 'reCAPTCHA v3 + Debug Token' : 'reCAPTCHA v3';
  return 'Not configured';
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

function getModel(mode) {
  if (!firebaseReady()) throw new Error('Firebase is not configured. Local evidence capture and export still work.');
  if (models.has(mode)) return models.get(mode);

  // The SDK captures App Check when getAI first creates each app's service.
  // Separate app instances let the device path run without loading reCAPTCHA.
  const onDevice = mode === InferenceMode.ONLY_ON_DEVICE;
  const app = initializeApp(config, onDevice ? 'claimkit-device' : 'claimkit-cloud');
  if (!onDevice) {
    if (!cloudReady()) throw new Error('App Check is not configured. Cloud AI is unavailable.');
    if (debugToken && typeof globalThis !== 'undefined') {
      globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
    }
    const provider = enterpriseKey
      ? new ReCaptchaEnterpriseProvider(enterpriseKey)
      : new ReCaptchaV3Provider(v3Key);
    cloudAppCheck = initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: false });
  }

  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const options = onDevice ? {
    mode,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en'] }, { type: 'image' }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }]
      },
      promptOptions: { responseConstraint: schema.toJSON() }
    }
  } : {
    mode,
    inCloudParams: {
      model: CLOUD_MODEL,
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema }
    }
  };
  const model = getGenerativeModel(ai, options);
  models.set(mode, model);
  return model;
}

const deviceSession = createDeviceSession(() => getModel(InferenceMode.ONLY_ON_DEVICE));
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
  if (inferenceSource && inferenceSource !== expectedSource) throw new Error('The SDK reported an unexpected inference source.');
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
  // Privacy-guarded hybrid routing: attempt on-device multimodal first;
  // only fall back to text-only cloud AI if explicitly approved by the user.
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
  const cloudResult = await draftCloudWithConsent({
    userDescription: context?.userDescription || '',
    fileName: context?.fileName || '(empty filename)'
  });
  return { ...cloudResult, hybridRoute: 'cloud_text_fallback_with_consent' };
}
