// Tracks only this page's SDK initialization. It does not prove model output or persistence.
export function createDeviceSession(getModel) {
  let initialized = false;
  let pending = null;
  return {
    isReady: () => initialized,
    async prepare(progress = () => {}) {
      if (initialized) return;
      if (!pending) {
        // Invoke synchronously during the initiating click to preserve user activation.
        try { pending = Promise.resolve(getModel().initializeDeviceModel(progress)); }
        catch (error) { pending = null; throw error; }
      }
      try { await pending; initialized = true; }
      finally { pending = null; }
    },
    requireModel() {
      if (!initialized) throw new Error('Prepare the on-device model first using the Initialize button.');
      return getModel();
    }
  };
}
