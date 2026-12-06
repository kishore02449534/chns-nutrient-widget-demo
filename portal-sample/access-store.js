(() => {
  const storageKey = 'chnsPortalSampleAccess';
  const starterToken = 'chns_demo_7f3a91c2d4e85b06';

  function createToken() {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return 'chns_demo_' + [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function starterAccess() {
    const access = { enabled: {}, tokens: {}, requested: {} };
    (window.CHNS_DEMO_CLIENTS || []).forEach((client) => {
      client.projects.forEach((project) => {
        if (project.enabledByDefault) {
          access.enabled[project.id] = true;
          access.tokens[project.id] = starterToken;
        }
      });
    });
    return access;
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && saved.enabled && saved.tokens && saved.requested) {
        const starter = starterAccess();
        Object.keys(starter.tokens).forEach((projectId) => {
          if (!saved.tokens[projectId]) {
            saved.tokens[projectId] = starter.tokens[projectId];
            saved.enabled[projectId] = true;
          }
        });
        return saved;
      }
    } catch (error) {
      return starterAccess();
    }
    return starterAccess();
  }

  function save(access) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(access));
    } catch (error) {
      return;
    }
  }

  function enable(access, projectId) {
    access.enabled[projectId] = true;
    if (!access.tokens[projectId]) access.tokens[projectId] = createToken();
    delete access.requested[projectId];
  }

  function disable(access, projectId) {
    delete access.enabled[projectId];
  }

  function isEnabled(access, projectId) {
    return Boolean(access.enabled[projectId]);
  }

  function isValidToken(access, projectId, token) {
    return isEnabled(access, projectId) && Boolean(token) && access.tokens[projectId] === token;
  }

  function reset() {
    const fresh = starterAccess();
    save(fresh);
    return fresh;
  }

  window.ChnsAccessStore = { load, save, enable, disable, isEnabled, isValidToken, reset };
})();
