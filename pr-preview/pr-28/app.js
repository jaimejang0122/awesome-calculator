const apiBaseUrl = (window.API_BASE_URL || '').replace(/\/+$/, '');
const form = document.querySelector('#calculator-form');
const result = document.querySelector('#result');
const errorMessage = document.querySelector('#error');
const eventStatus = document.querySelector('#event-status');
const healthStatus = document.querySelector('#health-status');
const healthIndicator = document.querySelector('#health-indicator');
const apiVersion = document.querySelector('#api-version');
const apiCommit = document.querySelector('#api-commit');
const userIdElement = document.querySelector('#user-id');
const userTierSelect = document.querySelector('#user-tier');
const flagList = document.querySelector('#flag-list');
const flagError = document.querySelector('#flag-error');
const variantStatus = document.querySelector('#variant-status');
const maintenanceBanner = document.querySelector('#maintenance-banner');
const powerOption = document.querySelector('#power-option');
const copyButton = document.querySelector('#copy-result');
const historyPanel = document.querySelector('#history-panel');
const historyList = document.querySelector('#history-list');

const userIdStorageKey = 'awesomeCalculatorUserId';
const tierStorageKey = 'awesomeCalculatorTier';
const flagLabels = {
  calcHistory: '계산 기록',
  powerOperation: '거듭제곱 연산',
  maintenanceBanner: '점검 안내',
  resultStyleExperiment: '결과 스타일 실험',
};

function showStorageWarning(error) {
  eventStatus.textContent = `브라우저 저장소를 사용할 수 없습니다: ${error.message}`;
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    showStorageWarning(error);
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    showStorageWarning(error);
    return false;
  }
}

function createUserId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `user-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getUserId() {
  const savedUserId = readStorage(userIdStorageKey);
  if (savedUserId) {
    return savedUserId;
  }
  const newUserId = createUserId();
  writeStorage(userIdStorageKey, newUserId);
  return newUserId;
}

const userId = getUserId();
let userTier = readStorage(tierStorageKey) || 'general';
let currentFlags = null;
let currentVariant = null;
let flagsLoaded = false;
let calculationCount = 0;
let lastResult = null;
const sentEventTypes = new Set();

userIdElement.textContent = userId;
userTierSelect.value = userTier;

function getEventStorageKey(type) {
  return `awesomeCalculatorEvent:${userId}:resultStyleExperiment:${type}`;
}

function hasSentEvent(type) {
  return sentEventTypes.has(type) || readStorage(getEventStorageKey(type)) === 'true';
}

async function sendExperimentEvent(type) {
  if (!currentVariant || hasSentEvent(type)) {
    return;
  }

  const payload = {
    type,
    experimentName: 'resultStyleExperiment',
    userId,
    tier: userTier,
    variant: currentVariant,
    timestamp: new Date().toISOString(),
  };

  try {
    const response = await fetch(`${apiBaseUrl}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const resultPayload = await response.json();
    if (!response.ok) {
      throw new Error(resultPayload.error || '실험 이벤트 기록에 실패했습니다.');
    }

    sentEventTypes.add(type);
    writeStorage(getEventStorageKey(type), 'true');
    eventStatus.textContent = type === 'exposure'
      ? '실험 노출을 기록했습니다.'
      : '실험 전환을 기록했습니다.';
  } catch (error) {
    eventStatus.textContent = `실험 이벤트 전송 실패: ${error.message}`;
  }
}

function readCalculationHistory() {
  const savedHistory = readStorage(`awesomeCalculatorHistory:${userId}`);
  if (!savedHistory) {
    return [];
  }
  try {
    const history = JSON.parse(savedHistory);
    return Array.isArray(history) ? history : [];
  } catch (error) {
    eventStatus.textContent = `계산 기록을 읽을 수 없습니다: ${error.message}`;
    return [];
  }
}

function renderHistory() {
  const historyEnabled = currentFlags && currentFlags.calcHistory;
  historyPanel.hidden = !historyEnabled;
  if (!historyEnabled) {
    return;
  }

  historyList.replaceChildren();
  for (const entry of readCalculationHistory()) {
    const item = document.createElement('li');
    item.textContent = entry;
    historyList.append(item);
  }
}

function saveCalculationHistory(operation, first, second, value) {
  const history = readCalculationHistory();
  history.unshift(`${first} ${operation} ${second} = ${value}`);
  writeStorage(`awesomeCalculatorHistory:${userId}`, JSON.stringify(history.slice(0, 10)));
  renderHistory();
}

function renderFlags(payload) {
  currentFlags = payload.flags;
  currentVariant = payload.variants.resultStyleExperiment;
  flagList.replaceChildren();

  for (const [name, enabled] of Object.entries(currentFlags)) {
    const item = document.createElement('li');
    item.textContent = `${flagLabels[name] || name}: ${enabled ? '켜짐' : '꺼짐'}`;
    flagList.append(item);
  }

  variantStatus.textContent = currentVariant
    ? `결과 스타일 실험 배정: ${currentVariant === 'treatment' ? '개선안' : '기본안'} (${currentVariant})`
    : '결과 스타일 실험에 배정되지 않았습니다.';
  maintenanceBanner.hidden = !currentFlags.maintenanceBanner;
  powerOption.hidden = !currentFlags.powerOperation;
  if (!currentFlags.powerOperation && form.elements.op.value === 'power') {
    form.elements.op.value = 'add';
  }
  renderHistory();
}

async function loadFlags() {
  if (!apiBaseUrl) {
    flagError.textContent = 'API 주소가 설정되지 않아 기능 설정을 불러올 수 없습니다.';
    return;
  }

  const query = new URLSearchParams({ userId, tier: userTier });
  try {
    const response = await fetch(`${apiBaseUrl}/flags?${query}`);
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || '기능 설정을 불러오지 못했습니다.');
    }
    flagError.textContent = '';
    renderFlags(payload);
    flagsLoaded = true;
  } catch (error) {
    flagError.textContent = `기능 설정 조회 실패: ${error.message}`;
  }
}

userTierSelect.addEventListener('change', async () => {
  userTier = userTierSelect.value;
  writeStorage(tierStorageKey, userTier);
  await loadFlags();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorMessage.textContent = '';
  result.textContent = '계산 중입니다.';
  if (!flagsLoaded) {
    await loadFlags();
  }

  const values = new FormData(form);
  const operation = values.get('op');
  const first = values.get('a');
  const second = values.get('b');
  const query = new URLSearchParams({
    op: operation,
    a: first,
    b: second,
    userId,
    tier: userTier,
  });

  try {
    const response = await fetch(`${apiBaseUrl}/calc?${query}`);
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || '계산 요청에 실패했습니다.');
    }

    lastResult = payload.result;
    calculationCount += 1;
    result.textContent = `결과: ${lastResult}`;
    const treatmentEnabled = currentVariant === 'treatment';
    result.classList.toggle('result-treatment', treatmentEnabled);
    copyButton.hidden = !treatmentEnabled;
    if (currentFlags && currentFlags.calcHistory) {
      saveCalculationHistory(operation, first, second, lastResult);
    }
    await sendExperimentEvent('exposure');
    if (calculationCount >= 2) {
      await sendExperimentEvent('conversion');
    }
  } catch (error) {
    result.textContent = '계산 결과를 가져오지 못했습니다.';
    errorMessage.textContent = error.message;
  }
});

copyButton.addEventListener('click', async () => {
  if (lastResult === null) {
    return;
  }
  try {
    await navigator.clipboard.writeText(String(lastResult));
    eventStatus.textContent = '계산 결과를 복사했습니다.';
    await sendExperimentEvent('conversion');
  } catch (error) {
    eventStatus.textContent = `계산 결과 복사 실패: ${error.message}`;
  }
});

async function loadHealth() {
  if (!apiBaseUrl) {
    healthIndicator.classList.add('offline');
    healthStatus.textContent = 'API 주소가 설정되지 않았습니다.';
    return;
  }

  try {
    const response = await fetch(`${apiBaseUrl}/health`);
    const health = await response.json();
    if (!response.ok || health.status !== 'ok') {
      throw new Error('API 상태 확인에 실패했습니다.');
    }
    healthIndicator.classList.add('online');
    healthStatus.textContent = '정상적으로 연결되었습니다.';
    apiVersion.textContent = health.version || '—';
    apiCommit.textContent = health.commit || '—';
  } catch (error) {
    healthIndicator.classList.add('offline');
    healthStatus.textContent = `API 연결 실패: ${error.message}`;
  }
}

loadFlags();
loadHealth();
