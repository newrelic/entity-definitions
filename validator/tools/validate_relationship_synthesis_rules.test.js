const { supportedResolverPair } = require('./validate_relationship_synthesis_rules');

const extract = { extractGuid: { attribute: 'entity.guid' } };
const lookup = { lookupGuid: { candidateCategory: 'HOST', fields: [{ field: 'hostname', attribute: 'host' }] } };
function build (account) {
  return { buildGuid: { account, domain: { value: 'INFRA' }, type: { value: 'HOST' }, identifier: { attribute: 'id' } } };
}
const buildAttribute = build({ attribute: 'accountId' });
const buildLookup = build({ lookup: true });

function rule (source, target) {
  return { name: 'TEST_RULE', relationship: { source, target } };
}

describe('supportedResolverPair accepts supported pairs', () => {
  test.each([
    ['extractGuid', 'extractGuid', extract, extract],
    ['extractGuid', 'buildGuid', extract, buildAttribute],
    ['extractGuid', 'buildGuid (account.lookup)', extract, buildLookup],
    ['extractGuid', 'lookupGuid', extract, lookup],
    ['buildGuid', 'extractGuid', buildAttribute, extract],
    ['buildGuid (account.lookup)', 'extractGuid', buildLookup, extract],
    ['buildGuid', 'buildGuid', buildAttribute, buildAttribute],
    ['buildGuid (account.lookup)', 'buildGuid', buildLookup, buildAttribute],
    ['buildGuid', 'buildGuid (account.lookup)', buildAttribute, buildLookup],
    ['lookupGuid', 'extractGuid', lookup, extract]
  ])('source %s + target %s', (_s, _t, source, target) => {
    expect(() => supportedResolverPair(rule(source, target))).not.toThrow();
  });
});

describe('supportedResolverPair rejects unsupported pairs', () => {
  test.each([
    ['lookupGuid', 'lookupGuid', lookup, lookup],
    ['lookupGuid', 'buildGuid', lookup, buildAttribute],
    ['lookupGuid', 'buildGuid (account.lookup)', lookup, buildLookup],
    ['buildGuid', 'lookupGuid', buildAttribute, lookup],
    ['buildGuid (account.lookup)', 'lookupGuid', buildLookup, lookup]
  ])('source %s + target %s', (_s, _t, source, target) => {
    expect(() => supportedResolverPair(rule(source, target)))
      .toThrow(/TEST_RULE: resolver pair source \w+ \+ target \w+ is not supported.*Source & Target/);
  });

  test('buildGuid with account.lookup on both sides', () => {
    expect(() => supportedResolverPair(rule(buildLookup, buildLookup)))
      .toThrow(/TEST_RULE: resolver pair source buildGuid \+ target buildGuid with account.lookup on both sides/);
  });

  test('error message names the pair found', () => {
    expect(() => supportedResolverPair(rule(lookup, buildAttribute)))
      .toThrow('source lookupGuid + target buildGuid');
  });
});

describe('supportedResolverPair leaves malformed resolvers to exactlyOneResolver', () => {
  test.each([
    ['missing source', null, extract],
    ['missing target', lookup, null],
    ['two resolvers in source', { ...lookup, ...buildAttribute }, lookup],
    ['empty target', lookup, {}]
  ])('%s', (_name, source, target) => {
    expect(() => supportedResolverPair(rule(source, target))).not.toThrow();
  });
});
