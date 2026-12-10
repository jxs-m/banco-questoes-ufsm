(() => {
  "use strict";

  const CONFIG = window.UFSM_SUPABASE_CONFIG || {};
  const OWNER_KEY = "ufsm_sync_owner_v1";
  const ACCOUNT_KEYS = {
    profile: "banco_ufsm_perfil_v1",
    progress: "banco_ufsm_progresso_v1",
    errorNotebook: "banco_ufsm_caderno_erros_v1",
    dailyHistory: "banco_ufsm_historico_diario_v1",
    simulations: "banco_ufsm_simulados_v1",
  };
  const accountButton = document.getElementById("btn-conta");
  const accountLabel = document.getElementById("btn-conta-label");
  const dialog = document.getElementById("dialogo-conta");
  const accountEmail = document.getElementById("conta-email");
  const statusText = document.getElementById("conta-status");
  const loginButton = document.getElementById("btn-login-google");
  const logoutButton = document.getElementById("btn-sair-conta");
  let client = null;
  let session = null;
  let syncReady = false;
  let syncTimer = null;
  let syncQueue = Promise.resolve();
  let currentStatus = "Entre com Google para sincronizar seus estudos entre dispositivos.";

  function setStatus(message) {
    currentStatus = message;
    if (statusText) statusText.textContent = message;
  }

  function renderAccount() {
    const user = session && session.user;
    if (accountLabel) accountLabel.textContent = user ? user.email || "Conta conectada" : "Entrar";
    if (accountButton) accountButton.title = user ? `Conta: ${user.email}` : "Entrar e sincronizar seus estudos";
    if (accountEmail) accountEmail.textContent = user ? user.email : "Nenhuma conta conectada";
    if (loginButton) loginButton.hidden = Boolean(user) || !client;
    if (logoutButton) logoutButton.hidden = !user;
    if (!client && loginButton) loginButton.disabled = true;
    if (statusText) statusText.textContent = currentStatus;
  }

  function readSnapshot() {
    const snapshot = {};
    for (const [field, key] of Object.entries(ACCOUNT_KEYS)) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        snapshot[field] = JSON.parse(raw);
      } catch {
      }
    }
    return snapshot;
  }

  function writeSnapshot(snapshot) {
    for (const [field, key] of Object.entries(ACCOUNT_KEYS)) {
      if (Object.hasOwn(snapshot, field)) {
        localStorage.setItem(key, JSON.stringify(snapshot[field]));
      } else {
        localStorage.removeItem(key);
      }
    }
  }

  function emptySnapshot() {
    return {
      profile: { nome: "Estudante", foto: null, metas: {} },
      progress: {},
      errorNotebook: {},
      dailyHistory: {},
      simulations: [],
    };
  }

  function mergeValues(remoteValue, localValue) {
    if (localValue === undefined) return remoteValue;
    if (remoteValue === undefined) return localValue;
    if (Array.isArray(remoteValue) && Array.isArray(localValue)) {
      const merged = [...remoteValue];
      const seen = new Set(remoteValue.map((item) => JSON.stringify(item)));
      for (const item of localValue) {
        const serialized = JSON.stringify(item);
        if (!seen.has(serialized)) {
          seen.add(serialized);
          merged.push(item);
        }
      }
      return merged;
    }
    if (
      remoteValue && localValue &&
      typeof remoteValue === "object" && typeof localValue === "object" &&
      !Array.isArray(remoteValue) && !Array.isArray(localValue)
    ) {
      const merged = { ...remoteValue };
      for (const [key, value] of Object.entries(localValue)) {
        merged[key] = mergeValues(remoteValue[key], value);
      }
      return merged;
    }
    return localValue;
  }

  function valuesMatch(left, right) {
    if (left === right) return true;
    if (Array.isArray(left) || Array.isArray(right)) {
      return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
        left.every((value, index) => valuesMatch(value, right[index]));
    }
    if (left && right && typeof left === "object" && typeof right === "object") {
      const leftKeys = Object.keys(left).sort();
      const rightKeys = Object.keys(right).sort();
      return leftKeys.length === rightKeys.length &&
        leftKeys.every((key, index) => key === rightKeys[index] && valuesMatch(left[key], right[key]));
    }
    return false;
  }

  async function fetchRemoteSnapshot(userId) {
    const { data, error } = await client
      .from("user_data")
      .select("payload")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data ? data.payload : null;
  }

  async function saveRemoteSnapshot(userId, snapshot) {
    const { error } = await client.from("user_data").upsert({
      user_id: userId,
      payload: snapshot,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) throw error;
  }

  async function prepareAccount(user) {
    setStatus("Carregando dados sincronizados...");
    const owner = localStorage.getItem(OWNER_KEY);
    const isSameAccount = !owner || owner === user.id;
    const localSnapshot = isSameAccount ? readSnapshot() : {};
    const remoteSnapshot = await fetchRemoteSnapshot(user.id);
    const merged = remoteSnapshot
      ? mergeValues(remoteSnapshot, localSnapshot)
      : (isSameAccount ? mergeValues({}, localSnapshot) : emptySnapshot());

    writeSnapshot(merged);
    localStorage.setItem(OWNER_KEY, user.id);
    await saveRemoteSnapshot(user.id, merged);
    syncReady = true;
    setStatus("Sincronizado com sua conta.");
  }

  async function syncNow() {
    if (!syncReady || !session) return;
    setStatus("Sincronizando...");
    try {
      const remoteSnapshot = await fetchRemoteSnapshot(session.user.id);
      const localSnapshot = readSnapshot();
      const merged = mergeValues(remoteSnapshot || {}, localSnapshot);
      const appNeedsReload = !valuesMatch(merged, localSnapshot);
      writeSnapshot(merged);
      await saveRemoteSnapshot(session.user.id, merged);
      setStatus("Sincronizado com sua conta.");
      if (appNeedsReload) window.location.reload();
    } catch (error) {
      setStatus(`Falha na sincronização: ${error.message || "verifique sua conexão."}`);
    }
  }

  function scheduleSync() {
    if (!syncReady || !session) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncQueue = syncQueue.then(syncNow, syncNow);
    }, 800);
  }

  async function initialize() {
    const hasConfig = typeof CONFIG.url === "string" && CONFIG.url.startsWith("https://") &&
      typeof CONFIG.anonKey === "string" && CONFIG.anonKey.length > 10;
    if (!hasConfig || !window.supabase || !window.supabase.createClient) {
      setStatus("Configure o projeto Supabase para ativar contas e sincronização.");
      renderAccount();
      return null;
    }

    client = window.supabase.createClient(CONFIG.url, CONFIG.anonKey);
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    session = data.session;
    renderAccount();
    if (session) await prepareAccount(session.user);

    client.auth.onAuthStateChange((event, nextSession) => {
      session = nextSession;
      if (event === "SIGNED_OUT") {
        syncReady = false;
        setStatus("Você saiu. Seus dados continuam salvos neste navegador.");
      }
      renderAccount();
    });
    return session;
  }

  if (accountButton && dialog) {
    accountButton.addEventListener("click", () => {
      renderAccount();
      if (typeof dialog.showModal === "function") dialog.showModal();
    });
  }

  const closeButton = document.getElementById("btn-fechar-conta");
  if (closeButton && dialog) closeButton.addEventListener("click", () => dialog.close());
  if (dialog) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }

  if (loginButton) {
    loginButton.addEventListener("click", async () => {
      if (!client) return;
      loginButton.disabled = true;
      try {
        setStatus("Abrindo o login do Google...");
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        const { error } = await client.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo },
        });
        if (error) setStatus(`Não foi possível iniciar o login: ${error.message}`);
      } catch (error) {
        setStatus(`Não foi possível iniciar o login: ${error.message || "verifique sua conexão."}`);
      } finally {
        loginButton.disabled = false;
      }
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      if (!client) return;
      logoutButton.disabled = true;
      try {
        const { error } = await client.auth.signOut();
        if (error) setStatus(`Não foi possível sair: ${error.message}`);
      } catch (error) {
        setStatus(`Não foi possível sair: ${error.message || "verifique sua conexão."}`);
      } finally {
        logoutButton.disabled = false;
      }
    });
  }

  window.UFSMAuthSync = {
    ready: initialize().catch((error) => {
      setStatus(`Sincronização indisponível: ${error.message || "erro ao conectar."}`);
      renderAccount();
      return null;
    }),
    scheduleSync,
  };
  renderAccount();
})();
