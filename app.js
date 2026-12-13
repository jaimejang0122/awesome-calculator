const apiBaseUrl = (window.API_BASE_URL || '').replace(/\/+$/, '');
const form = document.querySelector('#calculator-form');
const result = document.querySelector('#result');
const errorMessage = document.querySelector('#error');
const healthStatus = document.querySelector('#health-status');
const healthIndicator = document.querySelector('#health-indicator');
const apiVersion = document.querySelector('#api-version');
const apiCommit = document.querySelector('#api-commit');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorMessage.textContent = '';
  result.textContent = '계산 중입니다.';

  const values = new FormData(form);
  const query = new URLSearchParams({
    op: values.get('op'),
    a: values.get('a'),
    b: values.get('b'),
  });

  try {
    const response = await fetch(`${apiBaseUrl}/calc?${query}`);
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || '계산 요청에 실패했습니다.');
    }
    result.textContent = `결과: ${payload.result}`;
  } catch (error) {
    result.textContent = '계산 결과를 가져오지 못했습니다.';
    errorMessage.textContent = error.message;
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

loadHealth();
