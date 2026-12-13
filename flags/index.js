const crypto = require('node:crypto');
const definitions = require('../config/flags.json');

function getDefinition(flagName) {
  if (!Object.hasOwn(definitions, flagName)) {
    throw new Error(`존재하지 않는 플래그입니다: ${flagName}`);
  }
  return definitions[flagName];
}

function getEnvironmentName(flagName) {
  const flagPart = flagName.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
  return `FEATURE_${flagPart}`;
}

function getEnvironmentOverride(flagName) {
  const variableName = getEnvironmentName(flagName);
  const value = process.env[variableName];
  if (value === undefined) {
    return undefined;
  }
  if (value.toLowerCase() === 'true') {
    return true;
  }
  if (value.toLowerCase() === 'false') {
    return false;
  }
  throw new Error(`${variableName} 값은 true 또는 false여야 합니다.`);
}

function getBucket(user, flagName, salt = 'rollout') {
  const userId = user && user.userId !== undefined ? String(user.userId) : 'anonymous';
  const digest = crypto.createHash('sha256').update(`${userId}:${flagName}:${salt}`).digest();
  return digest.readUInt32BE(0) % 100;
}

function hasTargets(targeting = {}) {
  return (targeting.userIds && targeting.userIds.length > 0)
    || (targeting.tiers && targeting.tiers.length > 0);
}

function matchesTarget(user, targeting = {}) {
  const userId = user && user.userId !== undefined ? String(user.userId) : '';
  return (targeting.userIds || []).includes(userId)
    || (targeting.tiers || []).includes(user && user.tier);
}

function isEnabled(flagName, user = {}, rolloutOverride) {
  const definition = getDefinition(flagName);
  const environmentOverride = getEnvironmentOverride(flagName);
  if (environmentOverride !== undefined) {
    return environmentOverride;
  }

  if (hasTargets(definition.targeting)) {
    return matchesTarget(user, definition.targeting);
  }

  const rolloutPercentage = rolloutOverride === undefined
    ? definition.rolloutPercentage
    : rolloutOverride;
  if (rolloutPercentage !== undefined && rolloutPercentage !== null) {
    if (!Number.isFinite(rolloutPercentage) || rolloutPercentage < 0 || rolloutPercentage > 100) {
      throw new Error('롤아웃 비율은 0에서 100 사이여야 합니다.');
    }
    return getBucket(user, flagName) < rolloutPercentage;
  }

  return definition.defaultValue;
}

function getVariant(experimentName, user = {}) {
  const definition = getDefinition(experimentName);
  if (definition.type !== 'experiment') {
    throw new Error(`${experimentName} 플래그는 실험이 아닙니다.`);
  }
  if (!isEnabled(experimentName, user)) {
    return null;
  }

  const bucket = getBucket(user, experimentName, 'variant');
  let cumulativeWeight = 0;
  for (const [variant, weight] of Object.entries(definition.variants)) {
    cumulativeWeight += weight;
    if (bucket < cumulativeWeight) {
      return variant;
    }
  }
  throw new Error(`${experimentName} 실험의 variant 비율 합계가 100이 아닙니다.`);
}

function getFlags(user = {}) {
  const flags = {};
  const variants = {};
  for (const [flagName, definition] of Object.entries(definitions)) {
    flags[flagName] = isEnabled(flagName, user);
    if (definition.type === 'experiment') {
      variants[flagName] = flags[flagName] ? getVariant(flagName, user) : null;
    }
  }
  return { flags, variants };
}

module.exports = {
  definitions,
  getFlags,
  getVariant,
  isEnabled,
};
