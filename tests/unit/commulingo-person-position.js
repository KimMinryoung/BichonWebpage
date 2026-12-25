// Card colour by political position (data/commulingo/person-position.js).
const assert = require('node:assert/strict');
const { personPosition, collectionPosition } = require('../../data/commulingo/person-position');

const primary = (affiliationId, startYear) => [{ primary: true, affiliationId, startYear }];

// Collections win over affiliation; the first listed collection wins a tie.
assert.equal(personPosition(primary('state-soviet'), ['anarchist']), 'anarchist');
assert.equal(personPosition(primary('state-hungary'), ['socialist-bloc-reform-leader', 'dissident']), 'dissident');
assert.equal(personPosition(primary('russian-white'), ['imperial-white']), 'white');
assert.equal(personPosition(primary('state-poland'), ['counterrevolution']), 'white');

assert.equal(personPosition(primary('german-nazi'), ['counterrevolution', 'fascist']), 'fascist');
// Earlier-career collections yield to a communist affiliation.
assert.equal(personPosition(primary('russian-mensheviks'), ['social-democrat']), 'socialist');
assert.equal(personPosition(primary('party-polish-pzpr'), ['social-democrat']), 'red');
// Socialist-window service alone does not: Peidl's 1919 government.
assert.equal(personPosition(primary('state-hungary', 1919), ['social-democrat']), 'socialist');
assert.equal(personPosition([...primary('state-hungary', 1919), { primary: false, affiliationId: 'party-hungarian-communist' }], ['social-democrat']), 'red');
// A communist membership beside a career in a non-communist union or party does not either: Leipart.
assert.equal(personPosition([...primary('german-adgb', 1921), { primary: false, affiliationId: 'party-german-sed', startYear: 1946 }], ['social-democrat']), 'socialist');
assert.equal(personPosition(primary('russian-narodnaya-volya'), ['narodnik']), 'narodnik');
assert.equal(personPosition(primary('party-german-communist'), ['western-marxist']), 'western-marxist');
// A theorist in both keeps the earlier collection's colour (Mitchell: western Marxist, feminist, New Left).
assert.equal(personPosition([], ['western-marxist', 'feminist', 'new-left']), 'western-marxist');
assert.equal(personPosition([], ['feminist', 'new-left']), 'feminist');
assert.equal(personPosition([], ['new-left']), 'new-left');
assert.equal(personPosition(primary('state-vietnam', 1945), ['national-liberation']), 'red');
assert.equal(personPosition(primary('party-paigc'), ['national-liberation']), 'national-liberation');

// Explicit commitments cover pre-party communists and politically active
// writers; they do not turn state employment into an inferred ideology.
assert.equal(personPosition(primary(null), ['marxism']), 'red');
assert.equal(personPosition(primary('state-france'), ['marxism-leninism']), 'red');
assert.equal(personPosition(primary('soviet-party'), ['marxism-leninism']), 'red-soviet');
assert.equal(personPosition(primary('china-ccp'), ['maoism']), 'red-china');
assert.equal(personPosition(primary(null), ['maoism']), 'red-china');
assert.equal(personPosition(primary(null), ['juche']), 'red-korea');
assert.equal(personPosition(primary('state-north-korea'), ['marxism-leninism']), 'red-korea');
assert.equal(personPosition(primary('soviet-party'), ['liberal-republican', 'marxism-leninism']), 'liberal-republican');
// Communist oppositions take their own shades of red over a party red.
assert.equal(personPosition(primary('soviet-party'), ['trotskyism']), 'trotskyist');
assert.equal(personPosition(primary('party-german-communist'), ['left-communism']), 'left-communist');
assert.equal(personPosition(primary('party-italian-communist'), ['eurocommunism']), 'reform');
assert.equal(personPosition(primary(null), ['early-socialist']), 'socialist');
assert.equal(personPosition(primary(null), ['revolutionary-socialist']), 'revolutionary-socialist');
assert.equal(personPosition(primary('state-britain'), ['conservative']), 'conservative');
assert.equal(personPosition(primary(null), ['monarchist']), 'monarchist');
assert.equal(personPosition(primary(null), ['agrarian']), 'agrarian');
assert.equal(personPosition(primary(null), ['nationalist']), 'nationalist');
assert.equal(personPosition(primary(null), ['nationalist', 'fascist']), 'fascist');

// Each communist force keeps its own red; sub-affiliations follow their parent.
assert.equal(personPosition(primary('state-soviet'), []), 'red-soviet');
assert.equal(personPosition(primary('soviet-ukraine'), []), 'red-soviet');
assert.equal(personPosition(primary('soviet-left-opposition'), []), 'red-soviet');
assert.equal(personPosition(primary('china-pla'), []), 'red-china');
assert.equal(personPosition(primary('party-german-communist'), []), 'red');
assert.equal(personPosition(primary('comintern'), []), 'red');

// Partly socialist states: only service starting in the socialist window, or
// alongside a communist activity, is red. Unknown years stay neutral.
assert.equal(personPosition(primary('state-hungary', 1920), []), '');
assert.equal(personPosition(primary('state-hungary', 1956), []), 'red');
assert.equal(personPosition([{ primary: true, affiliationId: 'state-czechoslovakia', startYear: 1940, endYear: 1948 }], []), '');
// Partisans who started before liberation and served mostly after it are red.
assert.equal(personPosition([{ primary: true, affiliationId: 'state-yugoslavia', startYear: 1941, endYear: 1955 }], []), 'red');
assert.equal(personPosition(primary('state-vietnam'), []), '');
assert.equal(personPosition([...primary('state-vietnam'), { primary: false, affiliationId: 'party-vietnamese-communist' }], []), 'red');

// An unaffiliated primary (writer, theorist) takes the documented communist activity.
assert.equal(personPosition([{ primary: true, affiliationId: null }, { primary: false, affiliationId: 'soviet-party' }], []), 'red-soviet');
assert.equal(personPosition([{ primary: true, affiliationId: 'cuban-july-26' }, { primary: false, affiliationId: 'state-cuba', startYear: 1959 }], []), 'red');
assert.equal(personPosition([{ primary: true, affiliationId: 'cuban-july-26' }, { primary: false, affiliationId: 'party-cuban-communist' }], []), 'red');
assert.equal(personPosition([{ primary: true, affiliationId: 'state-usa' }, { primary: false, affiliationId: 'party-us-communist' }], []), '');

// No evidence of a position: neutral, never guessed.
assert.equal(personPosition(primary('state-usa'), []), '');
assert.equal(personPosition(primary('russian-mensheviks'), []), '');
assert.equal(personPosition([], []), '');

// Secondary chips in the detail head take each collection's own colour.
assert.equal(collectionPosition('socialist-bloc-reform-leader'), 'reform');
assert.equal(collectionPosition('marxism-leninism'), 'red');
assert.equal(collectionPosition('juche'), 'red-korea');
assert.equal(collectionPosition('no-such-collection'), '');

console.log('person position ok');
