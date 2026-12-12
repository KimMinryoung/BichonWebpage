/* global module, require, __dirname */
/* Scenario of 「붉은 전선 1918–1920」: the seasons of the Russian Civil
   War from the Czech revolt to Perekop, played from the Soviet side.
   The war's content and its rules as data (the end of this file); the
   engine that runs them is war/engine.js. Dates, names and the
   "역사에서는" notes follow the CommuLingo event /commulingo/events/civil-war
   and its timeline. Fronts are city chains from the inner city (nearest
   Moscow) outward; a front's line is how many of them the Reds hold, and
   history[] is that number at the end of each season. A threat's pressure
   is the strength the Reds needed to do as well as they did in history:
   meeting it repeats the season's historical change of line. holders[] names
   who held a front's lost cities in each season (a faction id below); a
   threat's foes[] names who attacks. */
(function (root) {
    'use strict';

    // The scenario's words are data (data/war/scenarios/civil-war.json,
    // services/war-text.js; dev_docs/war-engine.md 「화면 문구」): tx(key, …values)
    // is the text of key with its values filled in (war/words.js). A browser has them from
    // /games/war-text/civil-war.js, loaded before this file.
    const node = typeof module === 'object' && module.exports;
    const tx = (node ? require('../words') : root.WarWords).of(node
        ? require('../../../../services/war-text').scenarioWords('civil-war', __dirname)
        : (root.WarScenarioText || {})['civil-war'] || {});

    const P = id => '/commulingo/people/' + id;
    const T = id => '/commulingo/terms/' + id;
    const E = id => '/commulingo/events/' + id;
    // Where a voice's words were found: Russian Wikipedia and Wikisource,
    // Trotsky's military writings on marxists.org (Russian).
    const RU = page => 'https://ru.wikipedia.org/wiki/' + page;
    const WS = page => 'https://ru.wikisource.org/wiki/' + page;
    const TR = n => `https://www.marxists.org/russkij/trotsky/works/trotl${n}.html`;
    const TRS = page => `https://www.marxists.org/russkij/trotsky/${page}.htm`;
    // Stalin's Works, volume 4 (marxists.org, Russian).
    const ST = page => `https://www.marxists.org/russkij/stalin/t4/${page}.htm`;
    // A CommuLingo reference document.
    const D_ = id => '/commulingo/docs/' + id;

    const fronts = {
        east: {
            name: tx('fronts.east.name'), short: tx('fronts.east.short'),
            cities: [[tx('fronts.east.cities.0.0'), 55.79, 49.12], [tx('fronts.east.cities.1.0'), 54.31, 48.40], [tx('fronts.east.cities.2.0'), 53.20, 50.15], [tx('fronts.east.cities.3.0'), 54.74, 55.97], [tx('fronts.east.cities.4.0'), 56.84, 60.61]],
            history: [0, 2, 4, 3, 5, 5, 5, 5, 5],
            holders: ['czech', 'komuch', 'komuch', 'kolchak', 'kolchak', 'kolchak', 'kolchak', 'kolchak', 'kolchak'],
        },
        volga: {
            name: tx('fronts.volga.name'), short: tx('fronts.volga.short'),
            cities: [[tx('fronts.volga.cities.0.0'), 51.53, 46.03], [tx('fronts.volga.cities.1.0'), 48.71, 44.51]],
            history: [2, 2, 2, 2, 1, 1, 2, 2, 2],
            holders: ['don', 'don', 'don', 'don', 'denikin', 'denikin', 'denikin', 'denikin', 'denikin'],
        },
        south: {
            name: tx('fronts.south.name'), short: tx('fronts.south.short'),
            cities: [[tx('fronts.south.cities.0.0'), 54.19, 37.62], [tx('fronts.south.cities.1.0'), 52.97, 36.07], [tx('fronts.south.cities.2.0'), 51.73, 36.19], [tx('fronts.south.cities.3.0'), 49.99, 36.23], [tx('fronts.south.cities.4.0'), 47.24, 39.71], [tx('fronts.south.cities.5.0'), 45.04, 38.98]],
            history: [3, 3, 3, 4, 3, 2, 6, 6, 6],
            holders: ['central', 'central', 'central', 'denikin', 'denikin', 'denikin', 'denikin', 'wrangel', 'wrangel'],
            // Tula's arms works lost: the road to Moscow is open.
            defeat: { at: 0, outcome: { kind: 'moscow', title: tx('fronts.south.defeat.outcome.title'), text: tx('fronts.south.defeat.outcome.text') } },
        },
        northwest: {
            name: tx('fronts.northwest.name'), short: tx('fronts.northwest.short'),
            cities: [[tx('fronts.northwest.cities.0.0'), 59.94, 30.31], [tx('fronts.northwest.cities.1.0'), 59.57, 30.13], [tx('fronts.northwest.cities.2.0'), 59.37, 28.61]],
            history: [3, 3, 3, 3, 2, 1, 3, 3, 3],
            holders: ['central', 'yudenich', 'yudenich', 'yudenich', 'yudenich', 'yudenich', 'yudenich', 'yudenich', 'yudenich'],
            // Petrograd lost: the workers shaken, the party too; it can be
            // taken back. Its draft is lost while it is (mobilize).
            onLost: {
                at: 0, label: tx('fronts.northwest.onLost.label'), effects: { workers: -15, cohesion: -10 },
                note: tx('fronts.northwest.onLost.note'), regained: tx('fronts.northwest.onLost.regained'),
            },
        },
        north: {
            name: tx('fronts.north.name'), short: tx('fronts.north.short'),
            cities: [[tx('fronts.north.cities.0.0'), 59.22, 39.89], [tx('fronts.north.cities.1.0'), 64.54, 40.54]],
            history: [1, 1, 1, 1, 1, 1, 2, 2, 2],
            holders: ['allies', 'allies', 'allies', 'allies', 'allies', 'allies', 'north', 'north', 'north'],
            // Arkhangelsk retaken in the winter of 1920: the stores the
            // British left, and the Northern Army's soldiers who came over.
            prize: { at: 2, when: { turn: 'counter' }, food: 3, divisions: 1, what: tx('fronts.north.prize.what') },
        },
        west: {
            name: tx('fronts.west.name'), short: tx('fronts.west.short'),
            cities: [[tx('fronts.west.cities.0.0'), 54.78, 32.05], [tx('fronts.west.cities.1.0'), 53.90, 27.57], [tx('fronts.west.cities.2.0'), 52.23, 21.01]],
            history: [1, 1, 2, 2, 2, 1, 1, 2, 2],
            holders: ['central', 'central', 'central', 'poland', 'poland', 'poland', 'poland', 'poland', 'poland'],
            // Warsaw, the third city, is out of reach but for the march on
            // Warsaw, by winning the battle of Warsaw it brings. The march that falls
            // short is routed before the Vistula; the one that takes Warsaw
            // ends the Polish war (warsawTaken: the next season's divisions,
            // Crimea's pressure, a division at Perekop, the epilogue).
            cap: {
                reach: 2, unlock: { choice: 'warsaw', margin: 8 }, battle: { id: 'warsaw' },
                failed: { deserted: 3, note: tx('fronts.west.cap.failed.note') },
                reached: {
                    note: tx('fronts.west.cap.reached.note'),
                    reward: {
                        label: tx('fronts.west.cap.reached.reward.label'), flag: 'warsawTaken', workers: 8, cohesion: 5,
                        note: tx('fronts.west.cap.reached.reward.note'),
                    },
                },
            },
        },
        southwest: {
            name: tx('fronts.southwest.name'), short: tx('fronts.southwest.short'),
            cities: [[tx('fronts.southwest.cities.0.0'), 50.45, 30.52], [tx('fronts.southwest.cities.1.0'), 49.84, 24.03]],
            history: [0, 0, 0, 1, 1, 0, 1, 1, 1],
            holders: ['central', 'central', 'unr', 'poland', 'poland', 'denikin', 'poland', 'poland', 'poland'],
        },
        crimea: {
            name: tx('fronts.crimea.name'), short: tx('fronts.crimea.short'),
            cities: [[tx('fronts.crimea.cities.0.0'), 47.84, 35.14], [tx('fronts.crimea.cities.1.0'), 46.85, 35.37], [tx('fronts.crimea.cities.2.0'), 46.16, 33.69]],
            history: [0, 0, 0, 0, 0, 0, 2, 1, 3],
            holders: ['central', 'central', 'denikin', 'denikin', 'denikin', 'denikin', 'wrangel', 'wrangel', 'wrangel'],
        },
    };

    // Who the Reds fought. kind colours the map: white (the White movement
    // and its allies), interv (foreign intervention), central (Germany and
    // Austria), national (the new states). flag: horizontal stripes, top
    // first, as flown in these years. trait: what made each of them who
    // they were, and the lever the Reds had against it: on a front this
    // faction attacks, the pressure moves by `by` when `when` holds (the
    // train or a commissar on the front is / is not there, `at` reserve
    // divisions kept back, workers or peasants `below` a level). motion:
    // how its marker comes onto the map. spoils: what it leaves behind when
    // it breaks before a front with strength to spare.
    const TRICOLOR = ['#ffffff', '#0039a6', '#d52b1e'];
    const factions = {
        czech: {
            name: tx('factions.czech.name'), short: tx('factions.czech.short'), kind: 'white', flag: ['#ffffff', '#d7141a'], link: T('czechoslovak-legion'),
            sign: 'rails',
            note: tx('factions.czech.note'),
            trait: { name: tx('factions.czech.trait.name'), motion: 'rail', when: { not: { card: 'train' } }, by: 2, rule: tx('factions.czech.trait.rule'), text: tx('factions.czech.trait.text') },
            cries: { beaten: tx('factions.czech.cries.beaten'), surging: tx('factions.czech.cries.surging') },
            spoils: tx('factions.czech.spoils'),
        },
        komuch: {
            name: tx('factions.komuch.name'), short: tx('factions.komuch.short'), kind: 'white', link: T('komuch'),
            sign: 'charter',
            note: tx('factions.komuch.note'),
            trait: { name: tx('factions.komuch.trait.name'), motion: 'march', when: { stat: ['workers', '<', 55] }, by: 2, rule: tx('factions.komuch.trait.rule'), text: tx('factions.komuch.trait.text') },
            cries: { beaten: tx('factions.komuch.cries.beaten'), surging: tx('factions.komuch.cries.surging') },
            spoils: tx('factions.komuch.spoils'),
        },
        kolchak: {
            name: tx('factions.kolchak.name'), short: tx('factions.kolchak.short'), kind: 'white', flag: TRICOLOR, link: P('alexander-kolchak'),
            note: tx('factions.kolchak.note'),
            trait: { name: tx('factions.kolchak.trait.name'), motion: 'march', when: { stat: ['peasants', '<', 45] }, by: 2, rule: tx('factions.kolchak.trait.rule'), text: tx('factions.kolchak.trait.text') },
            cries: { beaten: tx('factions.kolchak.cries.beaten'), surging: tx('factions.kolchak.cries.surging') },
            spoils: tx('factions.kolchak.spoils'),
        },
        don: {
            name: tx('factions.don.name'), short: tx('factions.don.short'), kind: 'white', flag: ['#0033a0', '#ffd500', '#d52b1e'], link: T('don-republic'),
            sign: 'sabres',
            note: tx('factions.don.note'),
            trait: { name: tx('factions.don.trait.name'), motion: 'charge', when: { reserve: ['>=', 2] }, by: -2, rule: tx('factions.don.trait.rule'), text: tx('factions.don.trait.text') },
            cries: { beaten: tx('factions.don.cries.beaten'), surging: tx('factions.don.cries.surging') },
            spoils: tx('factions.don.spoils'),
        },
        denikin: {
            // On two fronts at once in 1919: a season's threat adds who led
            // it there, or which army (`as`), to 「데니킨군」 (`army`), and
            // gives it that commander's trait (`traits`); the
            // officers' regiments below are Kutepov's 1st Corps.
            name: tx('factions.denikin.name'), short: tx('factions.denikin.short'), army: tx('factions.denikin.army'), kind: 'white', flag: TRICOLOR, link: T('armed-forces-of-south-russia'),
            note: tx('factions.denikin.note'),
            trait: { name: tx('factions.denikin.trait.name'), motion: 'charge', when: { leader: false }, by: 2, rule: tx('factions.denikin.trait.rule'), text: tx('factions.denikin.trait.text') },
            cries: { beaten: tx('factions.denikin.cries.beaten'), surging: tx('factions.denikin.cries.surging') },
            spoils: tx('factions.denikin.spoils'),
        },
        yudenich: {
            name: tx('factions.yudenich.name'), short: tx('factions.yudenich.short'), kind: 'white', flag: TRICOLOR, link: T('north-western-army-white'),
            note: tx('factions.yudenich.note'),
            trait: { name: tx('factions.yudenich.trait.name'), motion: 'charge', when: { stat: ['workers', '<', 45] }, by: 2, rule: tx('factions.yudenich.trait.rule'), text: tx('factions.yudenich.trait.text') },
            cries: { beaten: tx('factions.yudenich.cries.beaten'), surging: tx('factions.yudenich.cries.surging') },
            spoils: tx('factions.yudenich.spoils'),
        },
        allies: {
            name: tx('factions.allies.name'), short: tx('factions.allies.short'), kind: 'interv', link: T('allied-intervention-russia'),
            sign: 'anchor',
            note: tx('factions.allies.note'),
            trait: { name: tx('factions.allies.trait.name'), motion: 'sail', when: { leader: true }, by: -1, rule: tx('factions.allies.trait.rule'), text: tx('factions.allies.trait.text') },
            cries: { beaten: tx('factions.allies.cries.beaten'), surging: tx('factions.allies.cries.surging') },
            spoils: tx('factions.allies.spoils'),
        },
        north: {
            name: tx('factions.north.name'), short: tx('factions.north.short'), kind: 'white', flag: TRICOLOR, link: T('northern-region-government'),
            note: tx('factions.north.note'),
            trait: { name: tx('factions.north.trait.name'), motion: 'march', when: { leader: true }, by: -2, rule: tx('factions.north.trait.rule'), text: tx('factions.north.trait.text') },
            cries: { beaten: tx('factions.north.cries.beaten'), surging: tx('factions.north.cries.surging') },
        },
        central: {
            name: tx('factions.central.name'), short: tx('factions.central.short'), kind: 'central', flag: ['#000000', '#ffffff', '#dd0000'], link: E('brest-litovsk'),
            sign: 'iron-cross',
            note: tx('factions.central.note'),
            trait: { name: tx('factions.central.trait.name'), motion: 'march', text: tx('factions.central.trait.text') },
            cries: { beaten: tx('factions.central.cries.beaten'), surging: tx('factions.central.cries.surging') },
            spoils: tx('factions.central.spoils'),
        },
        poland: {
            name: tx('factions.poland.name'), short: tx('factions.poland.short'), kind: 'national', flag: ['#ffffff', '#dc143c'], link: P('jozef-pilsudski'),
            sign: 'eagle',
            note: tx('factions.poland.note'),
            trait: { name: tx('factions.poland.trait.name'), motion: 'march', rule: tx('factions.poland.trait.rule'), text: tx('factions.poland.trait.text') },
            cries: { beaten: tx('factions.poland.cries.beaten'), surging: tx('factions.poland.cries.surging') },
            spoils: tx('factions.poland.spoils'),
        },
        unr: {
            name: tx('factions.unr.name'), short: tx('factions.unr.short'), kind: 'national', link: P('symon-petliura'),
            sign: 'trident',
            note: tx('factions.unr.note'),
            trait: { name: tx('factions.unr.trait.name'), motion: 'charge', when: { stat: ['peasants', '<', 40] }, by: 1, rule: tx('factions.unr.trait.rule'), text: tx('factions.unr.trait.text') },
            cries: { beaten: tx('factions.unr.cries.beaten'), surging: tx('factions.unr.cries.surging') },
            spoils: tx('factions.unr.spoils'),
        },
        wrangel: {
            name: tx('factions.wrangel.name'), short: tx('factions.wrangel.short'), kind: 'white', flag: TRICOLOR, link: P('pyotr-wrangel'),
            note: tx('factions.wrangel.note'),
            trait: { name: tx('factions.wrangel.trait.name'), motion: 'rail', when: { stat: ['peasants', '<', 40] }, by: 2, rule: tx('factions.wrangel.trait.rule'), text: tx('factions.wrangel.trait.text') },
            cries: { beaten: tx('factions.wrangel.cries.beaten'), surging: tx('factions.wrangel.cries.surging') },
            spoils: tx('factions.wrangel.spoils'),
        },
    };

    // What the Red Army's divisions were made of, season by season. A
    // turn's army[] lists [troop id, count]; the counts add up to its
    // mobilize (the game's unit, not the historical division count).
    const troops = {
        latvian: {
            name: tx('troops.latvian.name'), link: T('red-army'),
            note: tx('troops.latvian.note'),
        },
        baltic: {
            name: tx('troops.baltic.name'), link: T('orel-kromy-operation'),
            note: tx('troops.baltic.note'),
        },
        guards: {
            name: tx('troops.guards.name'), link: T('red-guards'),
            note: tx('troops.guards.note'),
        },
        volunteers: {
            name: tx('troops.volunteers.name'), link: T('red-army'),
            note: tx('troops.volunteers.note'),
        },
        internationalists: {
            name: tx('troops.internationalists.name'),
            note: tx('troops.internationalists.note'),
        },
        flotilla: {
            name: tx('troops.flotilla.name'), link: P('fyodor-raskolnikov'),
            note: tx('troops.flotilla.note'),
        },
        conscripts: {
            name: tx('troops.conscripts.name'), link: T('political-commissar'),
            note: tx('troops.conscripts.note'),
        },
        cavalry: {
            name: tx('troops.cavalry.name'), link: T('first-cavalry-army'),
            note: tx('troops.cavalry.note'),
        },
    };

    const frontOrder = ['northwest', 'north', 'west', 'southwest', 'south', 'crimea', 'volga', 'east'];
    const moscow = [tx('moscow.0'), 55.76, 37.62];
    // Lines at the start, June 1918. Ukraine and the Baltic are under German
    // occupation; Kharkiv and Rostov are in German and Don Cossack hands.
    const startLines = { east: 5, volga: 2, south: 3, northwest: 3, north: 2, west: 1, southwest: 0, crimea: 0 };

    // Action cards, played with command points before the season is settled.
    // effect: immediate on play (divisions, grain…); bonus: front strength at
    // settlement. turns: indices in which the card is offered.
    const cards = {
        train: {
            title: tx('cards.train.title'), short: tx('cards.train.short'), onRail: true, advisor: [tx('cards.train.advisor.0'), 'trotsky'], cost: 1, target: 'front', bonus: 3,
            turns: [0, 1, 2, 3, 4, 5, 6, 7],
            text: tx('cards.train.text'),
            note: tx('cards.train.note'),
            link: [tx('cards.train.link.0'), T('trotsky-train')],
        },
        requisition: {
            title: tx('cards.requisition.title'), advisor: [tx('cards.requisition.advisor.0'), 'lenin'], cost: 1, food: 5, peasants: -4,
            turns: [0, 1, 2, 3, 4, 5, 6, 7],
            text: tx('cards.requisition.text'),
            link: [tx('cards.requisition.link.0'), T('food-dictatorship')],
        },
        kombedy: {
            title: tx('cards.kombedy.title'), advisor: [tx('cards.kombedy.advisor.0'), 'sverdlov'], cost: 1, food: 3, peasants: -4, workers: 3,
            turns: [0, 1, 2],
            text: tx('cards.kombedy.text'),
            link: [tx('cards.kombedy.link.0'), T('kombedy-committees-of-the-poor')],
        },
        cheka: {
            title: tx('cards.cheka.title'), advisor: [tx('cards.cheka.advisor.0'), 'dzerzhinsky'], cost: 1, needs: 'unrest', idle: tx('cards.cheka.idle'), peasants: -3, cohesion: -3,
            turns: [1, 2, 3, 4, 5, 6, 7],
            text: tx('cards.cheka.text'),
            link: [tx('cards.cheka.link.0'), T('red-terror')],
        },
        amnesty: {
            title: tx('cards.amnesty.title'), advisor: [tx('cards.amnesty.advisor.0'), 'trotsky'], cost: 1, divisions: 2, cohesion: -3, escalates: true,
            turns: [3, 4, 5, 6],
            text: tx('cards.amnesty.text'),
            link: [tx('cards.amnesty.link.0'), T('desertion-commission-1918')],
        },
        propaganda: {
            title: tx('cards.propaganda.title'), advisor: [tx('cards.propaganda.advisor.0'), 'lenin'], cost: 1, calm: { fronts: ['north', 'south'], by: 2 },
            turns: [3, 4],
            text: tx('cards.propaganda.text'),
        },
        // Grain spent on the villages: while the requisition stands, the
        // only way the peasants' trust rises before the tax in kind.
        relief: {
            title: tx('cards.relief.title'), advisor: [tx('cards.relief.advisor.0'), 'kalinin'], cost: 1, food: -6, peasants: 4,
            when: { flag: 'razverstka', noFlag: 'tax' },
            turns: [4, 5, 6, 7],
            text: tx('cards.relief.text'),
            link: [tx('cards.relief.link.0'), T('prodrazvyorstka')],
        },
        partyWeek: {
            title: tx('cards.partyWeek.title'), advisor: [tx('cards.partyWeek.advisor.0'), 'lenin'], cost: 1, divisions: 3, workers: 4, cohesion: 3,
            turns: [5],
            text: tx('cards.partyWeek.text'),
        },
        cavalry: {
            title: tx('cards.cavalry.title'), advisor: [tx('cards.cavalry.advisor.0'), 'semyon-budyonny'], cost: 1, flag: 'cavalry', divisions: -2, effect: tx('cards.cavalry.effect'),
            turns: [6],
            text: tx('cards.cavalry.text'),
            note: tx('cards.cavalry.note'),
        },
        mironov: {
            title: tx('cards.mironov.title'), short: tx('cards.mironov.short'), advisor: [tx('cards.mironov.advisor.0'), 'filipp-mironov'], cost: 1, target: 'front', glyph: 'cavalry', fronts: ['crimea'], requires: 'mironov', bonus: 3,
            turns: [8],
            text: tx('cards.mironov.text'),
            note: tx('cards.mironov.note'),
            link: [tx('cards.mironov.link.0'), T('second-cavalry-army')],
        },
        // The 1st Cavalry Army turned from Lviv to the Vistula, as the
        // commander-in-chief ordered and the South-Western Front did not.
        // It is one army, on one front a season (no command).
        konarmia: {
            title: tx('cards.konarmia.title'), short: tx('cards.konarmia.short'), advisor: [tx('cards.konarmia.advisor.0'), 'sergey-kamenev'], cost: 0, target: 'front', fronts: ['south', 'southwest', 'crimea', 'west'], requires: 'cavalry', bonus: 4, glyph: 'cavalry',
            turns: [7, 8], historyAt: { poland: 'southwest', perekop: 'crimea' },
            effect: tx('cards.konarmia.effect'),
            text: tx('cards.konarmia.text'),
            note: tx('cards.konarmia.note'),
            link: [tx('cards.konarmia.link.0'), T('first-cavalry-army')],
            witness: { who: [tx('cards.konarmia.witness.who.0'), 'babel'], text: tx('cards.konarmia.witness.text'), src: [tx('cards.konarmia.witness.src.0'), D_('babel-cavalry-diary-1920') + '#entry-10'] },
        },
    };

    // One season each. threats: the active fronts and what the enemy brings.
    // choice: the season's dilemma, with the side history took.
    const turns = [
        {
            id: 'czech', date: tx('turns.czech.date'), end: [1918, 8], title: tx('turns.czech.title'),
            scene: {
                picture: 'czech',
                lead: tx('turns.czech.scene.lead'),
                witness: { as: tx('turns.czech.scene.witness.as'), text: tx('turns.czech.scene.witness.text'), src: [tx('turns.czech.scene.witness.src.0'), D_('food-dictatorship-decree-1918')] },
            },
            mobilize: 6, commissars: 1, army: [['latvian', 1], ['guards', 2], ['volunteers', 2], ['internationalists', 1]], phase: 1,
            brief: [
                tx('turns.czech.brief.0'),
                tx('turns.czech.brief.1'),
            ],
            voices: [
                { by: 'czech', at: 'east', text: tx('turns.czech.voices.0.text'), src: [tx('turns.czech.voices.0.src.0'), RU('Восстание_Чехословацкого_корпуса')] },
                { who: [tx('turns.czech.voices.1.who.0'), 'trotsky'], at: 'moscow', text: tx('turns.czech.voices.1.text'), src: [tx('turns.czech.voices.1.src.0'), RU('Восстание_Чехословацкого_корпуса')] },
                { by: 'komuch', at: 'east', text: tx('turns.czech.voices.2.text') },
                { by: 'allies', at: 'north', text: tx('turns.czech.voices.3.text') },
                { who: [tx('turns.czech.voices.4.who.0'), 'stalin'], at: 'volga', text: tx('turns.czech.voices.4.text'), src: [tx('turns.czech.voices.4.src.0'), ST('letter_lenin1')] },
            ],
            threats: {
                east: { pressure: 6, foes: ['czech', 'komuch'], text: tx('turns.czech.threats.east.text'), who: [tx('turns.czech.threats.east.who.0'), 'vladimir-kappel'] },
                volga: { pressure: 2, foes: ['don'], text: tx('turns.czech.threats.volga.text'), who: [tx('turns.czech.threats.volga.who.0'), 'pyotr-krasnov'] },
                north: { pressure: 1, foes: ['allies'], text: tx('turns.czech.threats.north.text') },
            },
            cards: ['train', 'requisition', 'kombedy'],
            // Tukhachevsky's August attack on Simbirsk.
            battle: 'simbirsk',
            incident: {
                id: 'leftsr', title: tx('turns.czech.incident.title'), who: [tx('turns.czech.incident.who.0'), 'maria-spiridonova'],
                text: tx('turns.czech.incident.text'),
                talk: [
                    { who: [tx('turns.czech.incident.talk.0.who.0'), 'maria-spiridonova'], text: tx('turns.czech.incident.talk.0.text') },
                    { who: [tx('turns.czech.incident.talk.1.who.0'), 'lenin'], text: tx('turns.czech.incident.talk.1.text') },
                    { as: tx('turns.czech.incident.talk.2.as'), text: tx('turns.czech.incident.talk.2.text') },
                ],
                options: [
                    { id: 'purge', label: tx('turns.czech.incident.options.purge.label'), peasants: -2, effect: tx('turns.czech.incident.options.purge.effect') },
                    { id: 'coalition', label: tx('turns.czech.incident.options.coalition.label'), cohesion: -3, peasants: 3, bars: ['kombedy'], effect: tx('turns.czech.incident.options.coalition.effect') },
                ],
                history: 'purge',
                after: tx('turns.czech.incident.after'),
                links: [[tx('turns.czech.incident.links.0.0'), T('left-sr-uprising-1918')], [tx('turns.czech.incident.links.1.0'), P('mikhail-muravyov')]],
            },
            choice: {
                title: tx('turns.czech.choice.title'), who: [tx('turns.czech.choice.who.0'), 'trotsky'],
                text: tx('turns.czech.choice.text'),
                talk: [
                    { who: [tx('turns.czech.choice.talk.0.who.0'), 'trotsky'], text: tx('turns.czech.choice.talk.0.text') },
                    { as: tx('turns.czech.choice.talk.1.as'), text: tx('turns.czech.choice.talk.1.text') },
                    { who: [tx('turns.czech.choice.talk.2.who.0'), 'lenin'], text: tx('turns.czech.choice.talk.2.text') },
                ],
                options: [
                    { id: 'experts', label: tx('turns.czech.choice.options.experts.label'), flag: 'experts', cohesion: -6, effect: tx('turns.czech.choice.options.experts.effect') },
                    { id: 'elected', label: tx('turns.czech.choice.options.elected.label'), cohesion: 4, divisions: 1, effect: tx('turns.czech.choice.options.elected.effect') },
                ],
                history: 'experts',
                after: tx('turns.czech.choice.after'),
                links: [[tx('turns.czech.choice.links.0.0'), T('military-opposition')], [tx('turns.czech.choice.links.1.0'), T('political-commissar')]],
            },
            after: tx('turns.czech.after'),
            links: [[tx('turns.czech.links.0.0'), T('czechoslovak-legion')], [tx('turns.czech.links.1.0'), T('komuch')], [tx('turns.czech.links.2.0'), T('ice-march-1918')], [tx('turns.czech.links.3.0'), T('allied-intervention-russia')], [tx('turns.czech.links.4.0'), E('civil-war')]],
        },
        {
            id: 'kazan', date: tx('turns.kazan.date'), end: [1918, 9], title: tx('turns.kazan.title'),
            scene: {
                picture: 'kazan',
                lead: tx('turns.kazan.scene.lead'),
                witness: { as: tx('turns.kazan.scene.witness.as'), text: tx('turns.kazan.scene.witness.text'), src: [tx('turns.kazan.scene.witness.src.0'), D_('civil-war-emergency-decrees-1918-1919')] },
            },
            mobilize: 7, commissars: 2, army: [['conscripts', 3], ['latvian', 1], ['guards', 1], ['internationalists', 1], ['flotilla', 1]], phase: 1, battle: 'kazan',
            brief: [
                tx('turns.kazan.brief.0'),
                tx('turns.kazan.brief.1'),
            ],
            voices: [
                { who: [tx('turns.kazan.voices.0.who.0'), 'trotsky'], at: 'east', text: tx('turns.kazan.voices.0.text'), src: [tx('turns.kazan.voices.0.src.0'), TR(710)] },
                { by: 'komuch', at: 'east', text: tx('turns.kazan.voices.1.text') },
                { who: [tx('turns.kazan.voices.2.who.0'), 'stalin'], at: 'volga', text: tx('turns.kazan.voices.2.text'), src: [tx('turns.kazan.voices.2.src.0'), ST('telegram_sverdlov')] },
                { by: 'don', who: [tx('turns.kazan.voices.3.who.0'), 'pyotr-krasnov'], at: 'volga', text: tx('turns.kazan.voices.3.text') },
            ],
            threats: {
                east: { pressure: 5, foes: ['komuch', 'czech'], text: tx('turns.kazan.threats.east.text'), who: [tx('turns.kazan.threats.east.who.0'), 'vladimir-kappel'] },
                volga: { pressure: 2, foes: ['don'], text: tx('turns.kazan.threats.volga.text'), who: [tx('turns.kazan.threats.volga.who.0'), 'pyotr-krasnov'] },
            },
            cards: ['train', 'requisition', 'kombedy', 'cheka'],
            choice: {
                title: tx('turns.kazan.choice.title'), who: [tx('turns.kazan.choice.who.0'), 'dzerzhinsky'],
                text: tx('turns.kazan.choice.text'),
                talk: [
                    { who: [tx('turns.kazan.choice.talk.0.who.0'), 'dzerzhinsky'], text: tx('turns.kazan.choice.talk.0.text') },
                    { who: [tx('turns.kazan.choice.talk.1.who.0'), 'sverdlov'], text: tx('turns.kazan.choice.talk.1.text') },
                    { as: tx('turns.kazan.choice.talk.2.as'), text: tx('turns.kazan.choice.talk.2.text') },
                ],
                options: [
                    { id: 'terror', label: tx('turns.kazan.choice.options.terror.label'), effect: tx('turns.kazan.choice.options.terror.effect') },
                    { id: 'tribunals', label: tx('turns.kazan.choice.options.tribunals.label'), peasants: 3, cohesion: -4, effect: tx('turns.kazan.choice.options.tribunals.effect') },
                ],
                history: 'terror',
                after: tx('turns.kazan.choice.after'),
                links: [[tx('turns.kazan.choice.links.0.0'), T('red-terror')], [tx('turns.kazan.choice.links.1.0'), T('cheka')], [tx('turns.kazan.choice.links.2.0'), P('dzerzhinsky')]],
            },
            after: tx('turns.kazan.after'),
            links: [[tx('turns.kazan.links.0.0'), T('battle-of-sviyazhsk-1918')], [tx('turns.kazan.links.1.0'), T('kazan-operation-1918')], [tx('turns.kazan.links.2.0'), T('volga-military-flotilla')], [tx('turns.kazan.links.3.0'), T('revvoensovet')], [tx('turns.kazan.links.4.0'), P('ioakim-vatsetis')]],
        },
        {
            id: 'tsaritsyn', date: tx('turns.tsaritsyn.date'), end: [1918, 12], title: tx('turns.tsaritsyn.title'),
            scene: {
                picture: 'tsaritsyn',
                lead: tx('turns.tsaritsyn.scene.lead'),
            },
            mobilize: 9, commissars: 2, army: [['conscripts', 6], ['guards', 1], ['internationalists', 1], ['flotilla', 1]], phase: 1, battle: 'tsaritsyn',
            brief: [
                tx('turns.tsaritsyn.brief.0'),
                tx('turns.tsaritsyn.brief.1'),
            ],
            voices: [
                { by: 'don', who: [tx('turns.tsaritsyn.voices.0.who.0'), 'pyotr-krasnov'], at: 'volga', text: tx('turns.tsaritsyn.voices.0.text') },
                { who: [tx('turns.tsaritsyn.voices.1.who.0'), 'trotsky'], at: 'moscow', text: tx('turns.tsaritsyn.voices.1.text'), src: [tx('turns.tsaritsyn.voices.1.src.0'), TRS('1931/stalin_school/10')] },
                { by: 'komuch', at: 'east', text: tx('turns.tsaritsyn.voices.2.text') },
                { by: 'kolchak', who: [tx('turns.tsaritsyn.voices.3.who.0'), 'alexander-kolchak'], at: 'east', text: tx('turns.tsaritsyn.voices.3.text') },
            ],
            threats: {
                east: { pressure: 7, foes: ['komuch', 'kolchak'], text: tx('turns.tsaritsyn.threats.east.text'), who: [tx('turns.tsaritsyn.threats.east.who.0'), 'alexander-kolchak'] },
                volga: { pressure: 5, foes: ['don'], text: tx('turns.tsaritsyn.threats.volga.text'), who: [tx('turns.tsaritsyn.threats.volga.who.0'), 'pyotr-krasnov'] },
            },
            cards: ['train', 'requisition', 'kombedy', 'cheka'],
            incident: {
                id: 'sytin', title: tx('turns.tsaritsyn.incident.title'), who: [tx('turns.tsaritsyn.incident.who.0'), 'stalin'],
                text: tx('turns.tsaritsyn.incident.text'),
                talk: [
                    { who: [tx('turns.tsaritsyn.incident.talk.0.who.0'), 'stalin'], text: tx('turns.tsaritsyn.incident.talk.0.text') },
                    { who: [tx('turns.tsaritsyn.incident.talk.1.who.0'), 'trotsky'], text: tx('turns.tsaritsyn.incident.talk.1.text') },
                    { who: [tx('turns.tsaritsyn.incident.talk.2.who.0'), 'sverdlov'], text: tx('turns.tsaritsyn.incident.talk.2.text') },
                ],
                options: [
                    { id: 'recall', label: tx('turns.tsaritsyn.incident.options.recall.label'), effect: tx('turns.tsaritsyn.incident.options.recall.effect') },
                    { id: 'tsaritsyn', label: tx('turns.tsaritsyn.incident.options.tsaritsyn.label'), flag: 'tsaritsynGroup', cohesion: 3, pressure: { volga: -2 }, effect: tx('turns.tsaritsyn.incident.options.tsaritsyn.effect') },
                ],
                history: 'recall',
                after: tx('turns.tsaritsyn.incident.after'),
                links: [[tx('turns.tsaritsyn.incident.links.0.0'), T('defence-of-tsaritsyn')], [tx('turns.tsaritsyn.incident.links.1.0'), P('voroshilov')], [tx('turns.tsaritsyn.incident.links.2.0'), P('pavel-sytin')], [tx('turns.tsaritsyn.incident.links.3.0'), D_('geller-stalinist-commissar-1989')]],
            },
            choice: {
                title: tx('turns.tsaritsyn.choice.title'), who: [tx('turns.tsaritsyn.choice.who.0'), 'lenin'], picture: 'requisition',
                text: tx('turns.tsaritsyn.choice.text'),
                talk: [
                    { who: [tx('turns.tsaritsyn.choice.talk.0.who.0'), 'lenin'], text: tx('turns.tsaritsyn.choice.talk.0.text') },
                    { as: tx('turns.tsaritsyn.choice.talk.1.as'), text: tx('turns.tsaritsyn.choice.talk.1.text') },
                ],
                options: [
                    { id: 'razverstka', label: tx('turns.tsaritsyn.choice.options.razverstka.label'), flag: 'razverstka', effect: tx('turns.tsaritsyn.choice.options.razverstka.effect') },
                    { id: 'market', label: tx('turns.tsaritsyn.choice.options.market.label'), flag: 'market', effect: tx('turns.tsaritsyn.choice.options.market.effect') },
                ],
                history: 'razverstka',
                after: tx('turns.tsaritsyn.choice.after'),
                links: [[tx('turns.tsaritsyn.choice.links.0.0'), T('prodrazvyorstka')], [tx('turns.tsaritsyn.choice.links.1.0'), T('war-communism')]],
            },
            after: tx('turns.tsaritsyn.after'),
            links: [[tx('turns.tsaritsyn.links.0.0'), T('defence-of-tsaritsyn')], [tx('turns.tsaritsyn.links.1.0'), T('omsk-coup-1918')], [tx('turns.tsaritsyn.links.2.0'), T('perm-operation-1918')], [tx('turns.tsaritsyn.links.3.0'), P('grigory-kulik')], [tx('turns.tsaritsyn.links.4.0'), T('red-terror')]],
        },
        {
            id: 'kolchak', date: tx('turns.kolchak.date'), end: [1919, 4], title: tx('turns.kolchak.title'),
            scene: {
                picture: 'kolchak',
                lead: tx('turns.kolchak.scene.lead'),
                witness: { as: tx('turns.kolchak.scene.witness.as'), text: tx('turns.kolchak.scene.witness.text'), src: [tx('turns.kolchak.scene.witness.src.0'), D_('civil-war-emergency-decrees-1918-1919')] },
            },
            mobilize: 13, commissars: 2, army: [['conscripts', 10], ['latvian', 1], ['cavalry', 1], ['internationalists', 1]], phase: 2,
            brief: [
                tx('turns.kolchak.brief.0'),
                tx('turns.kolchak.brief.1'),
            ],
            voices: [
                { by: 'kolchak', who: [tx('turns.kolchak.voices.0.who.0'), 'alexander-kolchak'], at: 'east', text: tx('turns.kolchak.voices.0.text') },
                { who: [tx('turns.kolchak.voices.1.who.0'), 'lenin'], at: 'moscow', text: tx('turns.kolchak.voices.1.text'), src: [tx('turns.kolchak.voices.1.src.0'), WS('Тезисы_ЦК_РКП(б)_в_связи_с_положением_Восточного_фронта_(Ленин)')] },
                { by: 'don', at: 'south', text: tx('turns.kolchak.voices.2.text') },
                { who: [tx('turns.kolchak.voices.3.who.0'), 'frunze'], at: 'east', text: tx('turns.kolchak.voices.3.text') },
                { who: [tx('turns.kolchak.voices.4.who.0'), 'stalin'], at: 'moscow', text: tx('turns.kolchak.voices.4.text'), src: [tx('turns.kolchak.voices.4.src.0'), ST('military_question')] },
            ],
            threats: {
                east: { pressure: 10, foes: ['kolchak'], text: tx('turns.kolchak.threats.east.text'), who: [tx('turns.kolchak.threats.east.who.0'), 'mikhail-hanzhin'] },
                south: { pressure: 6, foes: ['don', 'denikin'], text: tx('turns.kolchak.threats.south.text'), who: [tx('turns.kolchak.threats.south.who.0'), 'anton-denikin'] },
                volga: { pressure: 4, foes: ['don'], text: tx('turns.kolchak.threats.volga.text') },
            },
            cards: ['train', 'requisition', 'cheka', 'propaganda', 'amnesty'],
            incident: [{
                id: 'decossack', title: tx('turns.kolchak.incident.decossack.title'), who: [tx('turns.kolchak.incident.decossack.who.0'), 'sverdlov'],
                text: tx('turns.kolchak.incident.decossack.text'),
                talk: [
                    { who: [tx('turns.kolchak.incident.decossack.talk.0.who.0'), 'sverdlov'], text: tx('turns.kolchak.incident.decossack.talk.0.text') },
                    { who: [tx('turns.kolchak.incident.decossack.talk.1.who.0'), 'filipp-mironov'], text: tx('turns.kolchak.incident.decossack.talk.1.text') },
                    { who: [tx('turns.kolchak.incident.decossack.talk.2.who.0'), 'sokolnikov'], text: tx('turns.kolchak.incident.decossack.talk.2.text') },
                ],
                options: [
                    { id: 'enforce', label: tx('turns.kolchak.incident.decossack.options.enforce.label'), effect: tx('turns.kolchak.incident.decossack.options.enforce.effect') },
                    { id: 'suspend', label: tx('turns.kolchak.incident.decossack.options.suspend.label'), cohesion: -3, pressure: { south: -3 }, effect: tx('turns.kolchak.incident.decossack.options.suspend.effect') },
                ],
                history: 'enforce',
                after: tx('turns.kolchak.incident.decossack.after'),
                links: [[tx('turns.kolchak.incident.decossack.links.0.0'), T('decossackization')], [tx('turns.kolchak.incident.decossack.links.1.0'), T('vyoshenskaya-uprising')]],
            }, {
                id: 'congress8', title: tx('turns.kolchak.incident.congress8.title'), who: [tx('turns.kolchak.incident.congress8.who.0'), 'vladimir-smirnov'],
                text: tx('turns.kolchak.incident.congress8.text'),
                talk: [
                    { who: [tx('turns.kolchak.incident.congress8.talk.0.who.0'), 'vladimir-smirnov'], text: tx('turns.kolchak.incident.congress8.talk.0.text') },
                    { who: [tx('turns.kolchak.incident.congress8.talk.1.who.0'), 'voroshilov'], text: tx('turns.kolchak.incident.congress8.talk.1.text') },
                    { who: [tx('turns.kolchak.incident.congress8.talk.2.who.0'), 'lenin'], text: tx('turns.kolchak.incident.congress8.talk.2.text') },
                    { who: [tx('turns.kolchak.incident.congress8.talk.3.who.0'), 'stalin'], text: tx('turns.kolchak.incident.congress8.talk.3.text') },
                ],
                options: [
                    { id: 'compromise', label: tx('turns.kolchak.incident.congress8.options.compromise.label'), effect: tx('turns.kolchak.incident.congress8.options.compromise.effect') },
                    { id: 'opposition', label: tx('turns.kolchak.incident.congress8.options.opposition.label'), flag: 'advisers', cohesion: 4, effect: tx('turns.kolchak.incident.congress8.options.opposition.effect') },
                ],
                history: 'compromise',
                after: tx('turns.kolchak.incident.congress8.after'),
                links: [[tx('turns.kolchak.incident.congress8.links.0.0'), T('military-opposition')], [tx('turns.kolchak.incident.congress8.links.1.0'), P('vladimir-smirnov')], [tx('turns.kolchak.incident.congress8.links.2.0'), T('political-commissar')]],
            }],
            choice: {
                title: tx('turns.kolchak.choice.title'), who: [tx('turns.kolchak.choice.who.0'), 'frunze'],
                text: tx('turns.kolchak.choice.text'),
                talk: [
                    { who: [tx('turns.kolchak.choice.talk.0.who.0'), 'frunze'], text: tx('turns.kolchak.choice.talk.0.text') },
                    { as: tx('turns.kolchak.choice.talk.1.as'), text: tx('turns.kolchak.choice.talk.1.text') },
                    { who: [tx('turns.kolchak.choice.talk.2.who.0'), 'sergey-kamenev'], text: tx('turns.kolchak.choice.talk.2.text') },
                ],
                options: [
                    { id: 'flank', label: tx('turns.kolchak.choice.options.flank.label'), flag: 'flank', effect: tx('turns.kolchak.choice.options.flank.effect') },
                    { id: 'front', label: tx('turns.kolchak.choice.options.front.label'), effect: tx('turns.kolchak.choice.options.front.effect') },
                ],
                history: 'flank',
                after: tx('turns.kolchak.choice.after'),
                links: [[tx('turns.kolchak.choice.links.0.0'), P('frunze')], [tx('turns.kolchak.choice.links.1.0'), P('vasily-chapayev')]],
            },
            after: tx('turns.kolchak.after'),
            links: [[tx('turns.kolchak.links.0.0'), T('kolchak-spring-offensive-1919')], [tx('turns.kolchak.links.1.0'), T('eastern-front-counteroffensive-1919')], [tx('turns.kolchak.links.2.0'), P('alexander-kolchak')], [tx('turns.kolchak.links.3.0'), T('green-armies')]],
        },
        {
            id: 'directive', date: tx('turns.directive.date'), end: [1919, 7], title: tx('turns.directive.title'),
            scene: {
                picture: 'directive', poster: 'directive-poster',
                lead: tx('turns.directive.scene.lead'),
                witness: { who: [tx('turns.directive.scene.witness.who.0'), 'lenin'], text: tx('turns.directive.scene.witness.text'), src: [tx('turns.directive.scene.witness.src.0'), D_('civil-war-emergency-decrees-1918-1919')] },
            },
            mobilize: 15, commissars: 3, army: [['conscripts', 12], ['latvian', 1], ['cavalry', 2]], phase: 2, battle: 'ufa',
            brief: [
                tx('turns.directive.brief.0'),
                tx('turns.directive.brief.1'),
            ],
            voices: [
                { by: 'denikin', who: [tx('turns.directive.voices.0.who.0'), 'anton-denikin'], at: 'south', text: tx('turns.directive.voices.0.text'), src: [tx('turns.directive.voices.0.src.0'), RU('Московская_директива')] },
                { who: [tx('turns.directive.voices.1.who.0'), 'lenin'], at: 'moscow', text: tx('turns.directive.voices.1.text'), src: [tx('turns.directive.voices.1.src.0'), WS('Все_на_борьбу_с_Деникиным!_(Ленин)')] },
                { by: 'yudenich', at: 'northwest', text: tx('turns.directive.voices.2.text') },
                { by: 'kolchak', at: 'east', text: tx('turns.directive.voices.3.text') },
            ],
            threats: {
                east: { pressure: 5, foes: ['kolchak'], text: tx('turns.directive.threats.east.text') },
                south: { pressure: 9, foes: ['denikin'], traits: { denikin: { name: tx('turns.directive.threats.south.traits.denikin.name'), motion: 'charge', when: { stat: ['cohesion', '<', 50] }, by: 2, rule: tx('turns.directive.threats.south.traits.denikin.rule'), text: tx('turns.directive.threats.south.traits.denikin.text') } }, text: tx('turns.directive.threats.south.text'), who: [tx('turns.directive.threats.south.who.0'), 'anton-denikin'] },
                volga: { pressure: 3, foes: ['denikin'], as: { denikin: tx('turns.directive.threats.volga.as.denikin') }, traits: { denikin: { name: tx('turns.directive.threats.volga.traits.denikin.name'), motion: 'charge', when: { alloc: ['<', 2] }, by: 2, rule: tx('turns.directive.threats.volga.traits.denikin.rule'), text: tx('turns.directive.threats.volga.traits.denikin.text') } }, text: tx('turns.directive.threats.volga.text'), who: [tx('turns.directive.threats.volga.who.0'), 'pyotr-wrangel'] },
                northwest: { pressure: 4, foes: ['yudenich'], text: tx('turns.directive.threats.northwest.text'), who: [tx('turns.directive.threats.northwest.who.0'), 'nikolai-yudenich'] },
            },
            cards: ['train', 'requisition', 'relief', 'cheka', 'amnesty', 'propaganda'],
            incident: {
                id: 'hungary', title: tx('turns.directive.incident.title'), who: [tx('turns.directive.incident.who.0'), 'nykyfor-hryhoriv'],
                text: tx('turns.directive.incident.text'),
                talk: [
                    { who: [tx('turns.directive.incident.talk.0.who.0'), 'nykyfor-hryhoriv'], text: tx('turns.directive.incident.talk.0.text') },
                    { who: [tx('turns.directive.incident.talk.1.who.0'), 'bela-kun'], text: tx('turns.directive.incident.talk.1.text') },
                    { as: tx('turns.directive.incident.talk.2.as'), text: tx('turns.directive.incident.talk.2.text') },
                ],
                options: [
                    { id: 'crush', label: tx('turns.directive.incident.options.crush.label'), effect: tx('turns.directive.incident.options.crush.effect') },
                    { id: 'hungary', label: tx('turns.directive.incident.options.hungary.label'), divisions: -2, workers: 3, cohesion: 2, pressure: { south: 2 }, effect: tx('turns.directive.incident.options.hungary.effect') },
                ],
                history: 'crush',
                after: tx('turns.directive.incident.after'),
                links: [[tx('turns.directive.incident.links.0.0'), P('nykyfor-hryhoriv')], [tx('turns.directive.incident.links.1.0'), E('hungarian-soviet-republic-1919')]],
            },
            choice: {
                title: tx('turns.directive.choice.title'), who: [tx('turns.directive.choice.who.0'), 'sergey-kamenev'],
                text: tx('turns.directive.choice.text'),
                talk: [
                    { who: [tx('turns.directive.choice.talk.0.who.0'), 'ioakim-vatsetis'], text: tx('turns.directive.choice.talk.0.text') },
                    { who: [tx('turns.directive.choice.talk.1.who.0'), 'trotsky'], text: tx('turns.directive.choice.talk.1.text') },
                    { who: [tx('turns.directive.choice.talk.2.who.0'), 'sergey-kamenev'], text: tx('turns.directive.choice.talk.2.text') },
                    { who: [tx('turns.directive.choice.talk.3.who.0'), 'lenin'], text: tx('turns.directive.choice.talk.3.text') },
                ],
                options: [
                    { id: 'pursue', label: tx('turns.directive.choice.options.pursue.label'), flag: 'pursue', effect: tx('turns.directive.choice.options.pursue.effect') },
                    { id: 'turn', label: tx('turns.directive.choice.options.turn.label'), flag: 'turned', effect: tx('turns.directive.choice.options.turn.effect') },
                ],
                history: 'pursue',
                after: tx('turns.directive.choice.after'),
                links: [[tx('turns.directive.choice.links.0.0'), P('sergey-kamenev')], [tx('turns.directive.choice.links.1.0'), P('ioakim-vatsetis')]],
            },
            after: tx('turns.directive.after'),
            links: [[tx('turns.directive.links.0.0'), T('moscow-directive')], [tx('turns.directive.links.1.0'), T('ufa-operation-1919')], [tx('turns.directive.links.2.0'), T('chelyabinsk-operation-1919')], [tx('turns.directive.links.3.0'), T('krasnaya-gorka-mutiny')], [tx('turns.directive.links.4.0'), P('anton-denikin')], [tx('turns.directive.links.5.0'), P('nikolai-yudenich')]],
        },
        {
            id: 'orel', date: tx('turns.orel.date'), end: [1919, 10], title: tx('turns.orel.title'),
            scene: {
                picture: 'orel',
                lead: tx('turns.orel.scene.lead'),
            },
            mobilize: 16, commissars: 3, army: [['conscripts', 12], ['baltic', 2], ['cavalry', 2]], phase: 3, battle: 'orel',
            brief: [
                tx('turns.orel.brief.0'),
                tx('turns.orel.brief.1'),
            ],
            voices: [
                { by: 'denikin', who: [tx('turns.orel.voices.0.who.0'), 'alexander-kutepov'], at: 'south', text: tx('turns.orel.voices.0.text') },
                { by: 'yudenich', at: 'northwest', text: tx('turns.orel.voices.1.text') },
                { who: [tx('turns.orel.voices.2.who.0'), 'trotsky'], at: 'northwest', text: tx('turns.orel.voices.2.text'), src: [tx('turns.orel.voices.2.src.0'), TR(760)] },
                { by: 'poland', who: [tx('turns.orel.voices.3.who.0'), 'jozef-pilsudski'], at: 'west', text: tx('turns.orel.voices.3.text') },
                { who: [tx('turns.orel.voices.4.who.0'), 'stalin'], at: 'south', text: tx('turns.orel.voices.4.text'), src: [tx('turns.orel.voices.4.src.0'), ST('letter_southern_front')] },
            ],
            threats: {
                south: { pressure: 14, foes: ['denikin'], as: { denikin: tx('turns.orel.threats.south.as.denikin') }, text: tx('turns.orel.threats.south.text'), who: [tx('turns.orel.threats.south.who.0'), 'alexander-kutepov'] },
                northwest: { pressure: 6, foes: ['yudenich'], text: tx('turns.orel.threats.northwest.text'), who: [tx('turns.orel.threats.northwest.who.0'), 'nikolai-yudenich'] },
                volga: { pressure: 3, foes: ['denikin'], as: { denikin: tx('turns.orel.threats.volga.as.denikin') }, traits: { denikin: { name: tx('turns.orel.threats.volga.traits.denikin.name'), motion: 'charge', when: { alloc: ['<', 2] }, by: 2, rule: tx('turns.orel.threats.volga.traits.denikin.rule'), text: tx('turns.orel.threats.volga.traits.denikin.text') } }, text: tx('turns.orel.threats.volga.text'), who: [tx('turns.orel.threats.volga.who.0'), 'pyotr-wrangel'] },
                west: { pressure: 3, foes: ['poland'], text: tx('turns.orel.threats.west.text'), who: [tx('turns.orel.threats.west.who.0'), 'jozef-pilsudski'] },
            },
            cards: ['train', 'requisition', 'relief', 'cheka', 'amnesty', 'partyWeek'],
            incident: [{
                id: 'mironov', title: tx('turns.orel.incident.mironov.title'), who: [tx('turns.orel.incident.mironov.who.0'), 'filipp-mironov'],
                text: tx('turns.orel.incident.mironov.text'),
                talk: [
                    { who: [tx('turns.orel.incident.mironov.talk.0.who.0'), 'filipp-mironov'], text: tx('turns.orel.incident.mironov.talk.0.text') },
                    { as: tx('turns.orel.incident.mironov.talk.1.as'), text: tx('turns.orel.incident.mironov.talk.1.text') },
                    { who: [tx('turns.orel.incident.mironov.talk.2.who.0'), 'trotsky'], text: tx('turns.orel.incident.mironov.talk.2.text') },
                ],
                options: [
                    { id: 'pardon', label: tx('turns.orel.incident.mironov.options.pardon.label'), flag: 'mironov', effect: tx('turns.orel.incident.mironov.options.pardon.effect') },
                    { id: 'execute', label: tx('turns.orel.incident.mironov.options.execute.label'), cohesion: 3, effect: tx('turns.orel.incident.mironov.options.execute.effect') },
                ],
                history: 'pardon',
                after: tx('turns.orel.incident.mironov.after'),
                links: [[tx('turns.orel.incident.mironov.links.0.0'), P('filipp-mironov')], [tx('turns.orel.incident.mironov.links.1.0'), T('first-cavalry-army')]],
            }, {
                id: 'axis', title: tx('turns.orel.incident.axis.title'), who: [tx('turns.orel.incident.axis.who.0'), 'sergey-kamenev'],
                text: tx('turns.orel.incident.axis.text'),
                talk: [
                    { who: [tx('turns.orel.incident.axis.talk.0.who.0'), 'sergey-kamenev'], text: tx('turns.orel.incident.axis.talk.0.text') },
                    { who: [tx('turns.orel.incident.axis.talk.1.who.0'), 'trotsky'], text: tx('turns.orel.incident.axis.talk.1.text') },
                    { who: [tx('turns.orel.incident.axis.talk.2.who.0'), 'lenin'], text: tx('turns.orel.incident.axis.talk.2.text') },
                    { who: [tx('turns.orel.incident.axis.talk.3.who.0'), 'stalin'], text: tx('turns.orel.incident.axis.talk.3.text') },
                ],
                options: [
                    { id: 'shift', label: tx('turns.orel.incident.axis.options.shift.label'), cohesion: -3, effect: tx('turns.orel.incident.axis.options.shift.effect') },
                    { id: 'don', label: tx('turns.orel.incident.axis.options.don.label'), pressure: { south: 3, volga: -2 }, effect: tx('turns.orel.incident.axis.options.don.effect') },
                ],
                history: 'shift',
                after: tx('turns.orel.incident.axis.after'),
                links: [[tx('turns.orel.incident.axis.links.0.0'), T('mamontov-raid')], [tx('turns.orel.incident.axis.links.1.0'), T('orel-kromy-operation')], [tx('turns.orel.incident.axis.links.2.0'), D_('short-course-1938')]],
            }],
            choice: {
                title: tx('turns.orel.choice.title'), who: [tx('turns.orel.choice.who.0'), 'trotsky'],
                text: tx('turns.orel.choice.text'),
                talk: [
                    { who: [tx('turns.orel.choice.talk.0.who.0'), 'lenin'], text: tx('turns.orel.choice.talk.0.text') },
                    { who: [tx('turns.orel.choice.talk.1.who.0'), 'trotsky'], text: tx('turns.orel.choice.talk.1.text') },
                ],
                options: [
                    { id: 'hold', label: tx('turns.orel.choice.options.hold.label'), flag: 'heldPetrograd', effect: tx('turns.orel.choice.options.hold.effect') },
                    { id: 'yield', label: tx('turns.orel.choice.options.yield.label'), effect: tx('turns.orel.choice.options.yield.effect') },
                ],
                history: 'hold',
                after: tx('turns.orel.choice.after'),
                links: [[tx('turns.orel.choice.links.0.0'), T('seventh-army-red-army')], [tx('turns.orel.choice.links.1.0'), P('trotsky')]],
            },
            after: tx('turns.orel.after'),
            links: [[tx('turns.orel.links.0.0'), T('orel-kromy-operation')], [tx('turns.orel.links.1.0'), T('defence-of-petrograd-1919')], [tx('turns.orel.links.2.0'), T('mamontov-raid')], [tx('turns.orel.links.3.0'), T('makhnovshchina')], [tx('turns.orel.links.4.0'), P('semyon-budyonny')]],
        },
        {
            id: 'counter', date: tx('turns.counter.date'), end: [1920, 3], title: tx('turns.counter.title'),
            scene: {
                picture: 'counter',
                lead: tx('turns.counter.scene.lead'),
            },
            mobilize: 18, commissars: 3, army: [['conscripts', 14], ['baltic', 1], ['cavalry', 3]], phase: 4,
            brief: [
                tx('turns.counter.brief.0'),
                tx('turns.counter.brief.1'),
            ],
            voices: [
                { who: [tx('turns.counter.voices.0.who.0'), 'semyon-budyonny'], at: 'south', text: tx('turns.counter.voices.0.text') },
                { by: 'denikin', at: 'south', text: tx('turns.counter.voices.1.text') },
                { by: 'north', at: 'north', text: tx('turns.counter.voices.2.text') },
            ],
            threats: {
                south: { pressure: 13, foes: ['denikin'], traits: { denikin: { name: tx('turns.counter.threats.south.traits.denikin.name'), motion: 'march', when: { flag: 'mironov' }, by: -2, rule: tx('turns.counter.threats.south.traits.denikin.rule'), text: tx('turns.counter.threats.south.traits.denikin.text') } }, text: tx('turns.counter.threats.south.text') },
                volga: { pressure: 3, foes: ['denikin'], as: { denikin: tx('turns.counter.threats.volga.as.denikin') }, traits: { denikin: { name: tx('turns.counter.threats.volga.traits.denikin.name'), motion: 'march', when: { played: 'cavalry' }, by: -2, rule: tx('turns.counter.threats.volga.traits.denikin.rule'), text: tx('turns.counter.threats.volga.traits.denikin.text') } }, text: tx('turns.counter.threats.volga.text') },
                northwest: { pressure: 3, foes: ['yudenich'], text: tx('turns.counter.threats.northwest.text') },
                north: { pressure: 3, foes: ['north'], text: tx('turns.counter.threats.north.text') },
            },
            cards: ['train', 'requisition', 'relief', 'cheka', 'amnesty', 'cavalry'],
            choice: {
                title: tx('turns.counter.choice.title'), who: [tx('turns.counter.choice.who.0'), 'trotsky'],
                text: tx('turns.counter.choice.text'),
                talk: [
                    { who: [tx('turns.counter.choice.talk.0.who.0'), 'trotsky'], text: tx('turns.counter.choice.talk.0.text') },
                    { as: tx('turns.counter.choice.talk.1.as'), text: tx('turns.counter.choice.talk.1.text') },
                ],
                options: [
                    { id: 'keep', label: tx('turns.counter.choice.options.keep.label'), effect: tx('turns.counter.choice.options.keep.effect') },
                    { id: 'tax', label: tx('turns.counter.choice.options.tax.label'), flag: 'tax', effect: tx('turns.counter.choice.options.tax.effect') },
                ],
                history: 'keep',
                after: tx('turns.counter.choice.after'),
                links: [[tx('turns.counter.choice.links.0.0'), T('nep')], [tx('turns.counter.choice.links.1.0'), T('antonovshchina')]],
            },
            after: tx('turns.counter.after'),
            links: [[tx('turns.counter.links.0.0'), T('kharkov-operation-1919')], [tx('turns.counter.links.1.0'), T('rostov-novocherkassk-operation-1920')], [tx('turns.counter.links.2.0'), T('kuban-novorossiysk-operation-1920')], [tx('turns.counter.links.3.0'), T('great-siberian-ice-march')], [tx('turns.counter.links.4.0'), T('novorossiysk-evacuation-1920')], [tx('turns.counter.links.5.0'), T('first-cavalry-army')], [tx('turns.counter.links.6.0'), P('alexander-kolchak')]],
            battle: 'yegorlyk',
        },
        {
            id: 'poland', date: tx('turns.poland.date'), end: [1920, 8], title: tx('turns.poland.title'),
            scene: {
                picture: 'poland', poster: 'poland-poster',
                lead: tx('turns.poland.scene.lead'),
                witness: { who: [tx('turns.poland.scene.witness.who.0'), 'babel'], text: tx('turns.poland.scene.witness.text'), src: [tx('turns.poland.scene.witness.src.0'), D_('babel-cavalry-diary-1920') + '#entry-08'] },
            },
            mobilize: 19, commissars: 3, army: [['conscripts', 15], ['latvian', 1], ['cavalry', 3]], phase: 5, battle: 'warsaw',
            brief: [
                tx('turns.poland.brief.0'),
                tx('turns.poland.brief.1'),
            ],
            voices: [
                { by: 'poland', who: [tx('turns.poland.voices.0.who.0'), 'jozef-pilsudski'], at: 'west', text: tx('turns.poland.voices.0.text') },
                { by: 'wrangel', who: [tx('turns.poland.voices.1.who.0'), 'pyotr-wrangel'], at: 'crimea', text: tx('turns.poland.voices.1.text') },
                { who: [tx('turns.poland.voices.2.who.0'), 'trotsky'], at: 'west', text: tx('turns.poland.voices.2.text'), src: [tx('turns.poland.voices.2.src.0'), TR(798)] },
            ],
            threats: {
                west: { pressure: 10, foes: ['poland'], text: tx('turns.poland.threats.west.text'), who: [tx('turns.poland.threats.west.who.0'), 'jozef-pilsudski'] },
                southwest: { pressure: 8, foes: ['poland', 'unr'], text: tx('turns.poland.threats.southwest.text') },
                // The 1st Cavalry Army was on the South-Western Front this
                // summer, so Crimea's pressure does not count its +4.
                crimea: { pressure: 4, foes: ['wrangel'], text: tx('turns.poland.threats.crimea.text'), who: [tx('turns.poland.threats.crimea.who.0'), 'pyotr-wrangel'] },
            },
            cards: ['train', 'konarmia', 'requisition', 'relief', 'cheka', 'amnesty'],
            choice: {
                title: tx('turns.poland.choice.title'), who: [tx('turns.poland.choice.who.0'), 'tukhachevsky'],
                text: tx('turns.poland.choice.text'),
                talk: [
                    { who: [tx('turns.poland.choice.talk.0.who.0'), 'tukhachevsky'], text: tx('turns.poland.choice.talk.0.text') },
                    { who: [tx('turns.poland.choice.talk.1.who.0'), 'lenin'], text: tx('turns.poland.choice.talk.1.text') },
                    { who: [tx('turns.poland.choice.talk.2.who.0'), 'radek'], text: tx('turns.poland.choice.talk.2.text') },
                    { who: [tx('turns.poland.choice.talk.3.who.0'), 'stalin'], text: tx('turns.poland.choice.talk.3.text') },
                ],
                options: [
                    { id: 'warsaw', label: tx('turns.poland.choice.options.warsaw.label'), flag: 'warsaw', effect: tx('turns.poland.choice.options.warsaw.effect') },
                    { id: 'curzon', label: tx('turns.poland.choice.options.curzon.label'), flag: 'curzon', effect: tx('turns.poland.choice.options.curzon.effect') },
                ],
                history: 'warsaw',
                after: tx('turns.poland.choice.after'),
                links: [[tx('turns.poland.choice.links.0.0'), T('curzon-line')], [tx('turns.poland.choice.links.1.0'), T('battle-of-warsaw-1920')], [tx('turns.poland.choice.links.2.0'), E('soviet-polish-war')]],
            },
            after: tx('turns.poland.after'),
            links: [[tx('turns.poland.links.0.0'), T('kiev-offensive-1920')], [tx('turns.poland.links.1.0'), T('battle-of-warsaw-1920')], [tx('turns.poland.links.2.0'), P('tukhachevsky')], [tx('turns.poland.links.3.0'), P('jozef-pilsudski')]],
        },
        {
            id: 'perekop', date: tx('turns.perekop.date'), end: [1920, 11], title: tx('turns.perekop.title'),
            scene: {
                picture: 'perekop',
                lead: tx('turns.perekop.scene.lead'),
                witness: { who: [tx('turns.perekop.scene.witness.who.0'), 'babel'], text: tx('turns.perekop.scene.witness.text'), src: [tx('turns.perekop.scene.witness.src.0'), D_('babel-cavalry-diary-1920') + '#entry-63'] },
            },
            mobilize: 18, commissars: 3, army: [['conscripts', 14], ['latvian', 1], ['cavalry', 3]], phase: 6, battle: 'perekop',
            brief: [
                tx('turns.perekop.brief.0'),
                tx('turns.perekop.brief.1'),
            ],
            voices: [
                { who: [tx('turns.perekop.voices.0.who.0'), 'trotsky'], at: 'moscow', text: tx('turns.perekop.voices.0.text'), src: [tx('turns.perekop.voices.0.src.0'), TR(819)] },
                { by: 'wrangel', who: [tx('turns.perekop.voices.1.who.0'), 'pyotr-wrangel'], at: 'crimea', text: tx('turns.perekop.voices.1.text') },
                { who: [tx('turns.perekop.voices.2.who.0'), 'frunze'], at: 'crimea', text: tx('turns.perekop.voices.2.text'), src: [tx('turns.perekop.voices.2.src.0'), 'https://aif.ru/society/history/molchanie-barona-pochemu-vrangel-vinovat-v-krasnom-terrore-v-krymu'] },
            ],
            threats: {
                crimea: { pressure: 12, foes: ['wrangel'], text: tx('turns.perekop.threats.crimea.text'), who: [tx('turns.perekop.threats.crimea.who.0'), 'pyotr-wrangel'] },
            },
            cards: ['train', 'konarmia', 'mironov', 'requisition', 'relief', 'cheka'],
            choice: {
                title: tx('turns.perekop.choice.title'), who: [tx('turns.perekop.choice.who.0'), 'nestor-makhno'],
                text: tx('turns.perekop.choice.text'),
                talk: [
                    { who: [tx('turns.perekop.choice.talk.0.who.0'), 'nestor-makhno'], text: tx('turns.perekop.choice.talk.0.text') },
                    { who: [tx('turns.perekop.choice.talk.1.who.0'), 'frunze'], text: tx('turns.perekop.choice.talk.1.text') },
                    { as: tx('turns.perekop.choice.talk.2.as'), text: tx('turns.perekop.choice.talk.2.text') },
                ],
                options: [
                    { id: 'makhno', label: tx('turns.perekop.choice.options.makhno.label'), flag: 'makhno', effect: tx('turns.perekop.choice.options.makhno.effect') },
                    { id: 'alone', label: tx('turns.perekop.choice.options.alone.label'), cohesion: 3, effect: tx('turns.perekop.choice.options.alone.effect') },
                ],
                history: 'makhno',
                after: tx('turns.perekop.choice.after'),
                links: [[tx('turns.perekop.choice.links.0.0'), T('starobilsk-agreement')], [tx('turns.perekop.choice.links.1.0'), P('semyon-karetnik')], [tx('turns.perekop.choice.links.2.0'), P('nestor-makhno')]],
            },
            after: tx('turns.perekop.after'),
            links: [[tx('turns.perekop.links.0.0'), T('northern-taurida-operation-1920')], [tx('turns.perekop.links.1.0'), T('kakhovka-bridgehead')], [tx('turns.perekop.links.2.0'), T('perekop-chongar-operation')], [tx('turns.perekop.links.3.0'), T('crimean-evacuation-1920')], [tx('turns.perekop.links.4.0'), T('peace-of-riga-1921')], [tx('turns.perekop.links.5.0'), P('frunze')], [tx('turns.perekop.links.6.0'), P('pyotr-wrangel')]],
        },
    ];

    // Tactical battles, by id; a season's battle names one. A battle
    // fought on a front (front) takes its Red order of battle from the
    // season's plan there. final: the battle ends the war; otherwise it is
    // fought when the season is sent and its result joins the front's
    // strength before the settlement. cls is a terrain's look on the board;
    // legend lists the board's key.

    // The decisive battle: Perekop, the Sivash and Chongar, 7–12 November
    // 1920. Grid rows run north (Red mainland) to south (Crimea). Terrain:
    // . steppe, ~ Sivash shallows (fordable while the west wind holds),
    // # deep water, W the Turkish Wall, Y the Yushun lines, C the Chongar
    // positions, b the burnt Chongar bridge, t town.
    // Feats: a unit's decisive moment, once a battle. kind
    // strike (plus damage, no counter), assault (on a fortification only,
    // its ground ignored, after `after` Red blows on fortifications),
    // muster (a new unit beside it), ride (move +mv this turn, past the
    // enemy). Units sharing a feat share its one use.
    // The battles' two sides (war/battle.js): the units' side ids.
    // The Whites' and the Poles' named men (battle.js 「Gifts and
    // aces」): each a man who was at that battle, doing that. No chance in
    // it: a gift works always, or on its stated turn, or once when its
    // condition holds.
    const KAPPEL = [tx('KAPPEL.0'), 'vladimir-kappel'], KUTEPOV = [tx('KUTEPOV.0'), 'alexander-kutepov'];
    const OFFICERS = { id: 'officers', name: tx('OFFICERS.name'), kind: 'unshaken', who: KUTEPOV,
        text: tx('OFFICERS.text'),
        history: tx('OFFICERS.history') };
    const SIDES = { player: 'red', enemy: 'white' };
    // The arms of this war and their sorts (battle.js KINDS, a board's kinds): a unit's name on the
    // screen (ui.kinds) tells how far it moves and shoots, so no unit says either itself
    // (2026-12-05, the owner). An armoured train is a gun on the rails (rail: true).
    const ARMS = {
        inf: { mv: 3 }, garrison: { as: 'inf', mv: 2 }, shock: { as: 'inf', mv: 4 },
        cav: { mv: 5 }, cossack: { as: 'cav', mv: 4 },
        art: { mv: 2, range: 2 }, heavyart: { as: 'art', mv: 2, range: 3 }, horseart: { as: 'art', mv: 3, range: 2 }, flotilla: { as: 'art', mv: 4, range: 2, naval: true },
    };
    const THIRD_ASSAULT = {
        id: 'third-assault', name: tx('THIRD_ASSAULT.name'), kind: 'assault', after: 2, plus: 2,
        text: tx('THIRD_ASSAULT.text'),
        history: tx('THIRD_ASSAULT.history'),
    };
    const perekop = {
        id: 'perekop', sides: SIDES, kinds: ARMS, ground: 'steppe', front: 'crimea', final: true,
        scene: { picture: 'battle-perekop' },
        title: tx('perekop.title'), date: tx('perekop.date'),
        settle: tx('perekop.settle'), open: tx('perekop.open'), board: tx('perekop.board'),
        ford: tx('perekop.ford'), reserveName: tx('perekop.reserveName'),
        strikeNote: tx('perekop.strikeNote'),
        legend: [['steppe', tx('perekop.legend.0.1')], ['ford', tx('perekop.legend.1.1')], ['wall', tx('perekop.legend.2.1')], ['yushun', tx('perekop.legend.3.1')], ['strait', tx('perekop.legend.4.1')], ['town', tx('perekop.legend.5.1')]],
        map: [
            '#............',
            '#............',
            '#...~~~~~~...',
            '#WWW~~~~~~...',
            '#...~~~~~~~..',
            '#t..~~...~~..',
            '#...~....~#bb',
            '#.........CCC',
            '#YYYYYYYYY...',
            '#..t.........',
            '#.........t..',
            '#............',
        ],
        // The board's voices (war/ui/game.js renderBattleVoice): when says
        // the moment (start, goal emptied, turned:<line>, flood, reserve,
        // turn:N); unit, the speakers in order of preference; by / who /
        // face, the picture. src as for a season's voices; without it 각색.
        voices: [
            { when: 'feat:into-crimea', unit: 'r2c', who: [tx('perekop.voices.feat_into-crimea.who.0'), 'filipp-mironov'], text: tx('perekop.voices.feat_into-crimea.text') },
            { when: 'feat:konarmia-pursuit', unit: 'r1c', who: [tx('perekop.voices.feat_konarmia-pursuit.who.0'), 'semyon-budyonny'], text: tx('perekop.voices.feat_konarmia-pursuit.text') },
            { when: 'feat:tachanka-wall', unit: 'rmk', who: [tx('perekop.voices.feat_tachanka-wall.who.0'), 'semyon-karetnik'], text: tx('perekop.voices.feat_tachanka-wall.text') },
            { when: 'start', unit: ['r15', 'r52'], face: 'red-soldier', text: tx('perekop.voices.start.text') },
            { when: 'start', unit: ['w1', 'w2'], by: 'wrangel', text: tx('perekop.voices.start.text#2') },
            { when: 'start', unit: ['r51a', 'r51g'], who: [tx('perekop.voices.start.who.0'), 'vasily-blyukher'], text: tx('perekop.voices.start.text#3') },
            { when: 'start', unit: 'rmk', who: [tx('perekop.voices.start.who.0#2'), 'semyon-karetnik'], text: tx('perekop.voices.start.text#4') },
            { when: 'reserve', unit: 'w4', who: [tx('perekop.voices.reserve.who.0'), 'ivan-barbovich'], by: 'wrangel', text: tx('perekop.voices.reserve.text') },
            { when: 'flood', unit: ['r15', 'r52', 'rmk'], face: 'red-soldier', text: tx('perekop.voices.flood.text') },
            { when: 'turned:wall', unit: ['w1', 'w2', 'w2b', 'w5'], by: 'wrangel', text: tx('perekop.voices.turned_wall.text') },
            { when: 'turned:chongar', unit: ['wc1', 'wc2', 'wcg'], by: 'wrangel', text: tx('perekop.voices.turned_chongar.text') },
            { when: 'turn:10', unit: ['r1c', 'r15', 'r51a', 'r30'], face: 'red-soldier', text: tx('perekop.voices.turn_10.text') },
            { when: 'feat:third-assault', unit: ['r51a', 'r51b'], who: [tx('perekop.voices.feat_third-assault.who.0'), 'vasily-blyukher'], text: tx('perekop.voices.feat_third-assault.text') },
            { when: 'surrender', unit: ['r15', 'r52', 'r51a', 'r30', 'r1c'], face: 'red-soldier', text: tx('perekop.voices.surrender.text') },
            // The cavalry armies where the sources put them: the 1st by Salkovo on the Chongar road (its road down the Arabat
            // spit was shut by the fleet's guns); the 2nd in by Perekop on turn 7 (about 10 November) to meet Barbovich before
            // Yushun (RU-WP; civil-war-game.md 4.8.4).
            { when: 'arrive', unit: 'r2c', who: [tx('perekop.voices.arrive.who.0'), 'filipp-mironov'], text: tx('perekop.voices.arrive.text') },
            { when: 'start', unit: 'r1c', who: [tx('perekop.voices.start.who.0#3'), 'semyon-budyonny'], text: tx('perekop.voices.start.text#5') },
        ],
        goals: [{ at: [9, 3], name: tx('perekop.goals.0.name') }, { at: [10, 10], name: tx('perekop.goals.1.name') }],
        // The Salkovo–Dzhankoy railway over the Chongar strait: the train's road.
        rails: [[0, 10], [1, 10], [2, 10], [3, 10], [3, 11], [4, 11], [5, 11], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11], [10, 10]],
        towns: [[tx('perekop.towns.0.0'), 5, 1]],
        places: [[tx('perekop.places.0.0'), 3, 0.1], [tx('perekop.places.1.0'), 3, 6], [tx('perekop.places.2.0'), 6, 5], [tx('perekop.places.3.0'), 8, 0.1], [tx('perekop.places.4.0'), 0, 4], [tx('perekop.places.5.0'), 2, 9.6], [tx('perekop.places.6.0'), 6, 9.2], [tx('perekop.places.7.0'), 11, 6]],
        windTurns: 4,
        // The night of 7–8 November: fog over the Sivash.
        fog: { turns: [1, 2] },
        turnLimit: 10,
        // A battle without a quick reward: the turns its quick merit asks
        // (ui.merits, shown only), from war-balance.js's strong player.
        par: 7,
        // A Red unit on dry ground in a line's rear (the outlined area on
        // the board) turns it; its garrison makes for the fallback tile.
        lines: {
            wall: { name: tx('perekop.lines.wall.name'), rear: { rows: [4, 7], cols: [1, 8] }, label: [7, 4.1], fallback: [7, 2] },
            chongar: { name: tx('perekop.lines.chongar.name'), rear: { rows: [8, 11], cols: [9, 12] }, label: [11, 9.1], fallback: [9, 11] },
        },
        // The White reserve answers Red units past a sector's alarm row
        // (coming south, rows growing).
        sectors: {
            perekop: { name: tx('perekop.sectors.perekop.name'), cols: [0, 8], alarm: { axis: 'r', at: 4, dir: 1 } },
            chongar: { name: tx('perekop.sectors.chongar.name'), cols: [9, 12], alarm: { axis: 'r', at: 6, dir: 1 } },
        },
        terrain: {
            '.': { name: tx('perekop.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            '~': { name: tx('perekop.terrain.wave.name'), cost: 2, def: -1, ford: true, cls: 'ford' },
            '#': { name: tx('perekop.terrain.hash.name'), cost: 99, def: 0, cls: 'deep' },
            W: { name: tx('perekop.terrain.W.name'), cost: 3, def: 3, fort: 'wall', cls: 'wall' },
            Y: { name: tx('perekop.terrain.Y.name'), cost: 2, def: 2, fort: 'yushun', cls: 'yushun' },
            C: { name: tx('perekop.terrain.C.name'), cost: 2, def: 2, fort: 'chongar', cls: 'chongar' },
            b: { name: tx('perekop.terrain.b.name'), cost: 2, def: 0, cls: 'strait' },
            t: { name: tx('perekop.terrain.t.name'), cost: 1, def: 1, cls: 'town' },
        },
        units: [
            { id: 'r51a', tag: '51', side: 'red', name: tx('perekop.units.r51a.name'), sub: tx('perekop.units.r51a.sub'), kind: 'inf', at: [0, 1], hp: 10, atk: 5, def: 3, person: [tx('perekop.units.r51a.person.0'), 'vasily-blyukher'], feat: THIRD_ASSAULT },
            { id: 'r51b', tag: tx('perekop.units.r51b.tag'), side: 'red', name: tx('perekop.units.r51b.name'), sub: tx('perekop.units.r51b.sub'), kind: 'inf', at: [0, 3], hp: 10, atk: 5, def: 3, need: 5, feat: THIRD_ASSAULT },
            { id: 'r51g', tag: tx('perekop.units.r51g.tag'), side: 'red', name: tx('perekop.units.r51g.name'), kind: 'art', at: [1, 2], hp: 7, atk: 5, def: 1 },
            { id: 'r6g', tag: tx('perekop.units.r6g.tag'), side: 'red', name: tx('perekop.units.r6g.name'), kind: 'art', at: [1, 1], hp: 7, atk: 5, def: 1, need: 3 },
            { id: 'rcz', tag: tx('perekop.units.rcz.tag'), side: 'red', name: tx('perekop.units.rcz.name'), sub: tx('perekop.units.rcz.sub'), kind: 'inf', at: [0, 2], hp: 10, atk: 4, def: 3, flag: 'curzon' },
            { id: 'rwz', tag: tx('perekop.units.rwz.tag'), side: 'red', name: tx('perekop.units.rwz.name'), sub: tx('perekop.units.rwz.sub'), kind: 'inf', at: [0, 4], hp: 10, atk: 5, def: 3, flag: 'warsawTaken' },
            { id: 'r15', tag: '15', side: 'red', name: tx('perekop.units.r15.name'), sub: tx('perekop.units.r15.sub'), kind: 'inf', at: [1, 5], hp: 10, atk: 4, def: 3, lead: true },
            { id: 'rmk', tag: tx('perekop.units.rmk.tag'), look: 'tachanka', side: 'red', name: tx('perekop.units.rmk.name'), sub: tx('perekop.units.rmk.sub'), kind: 'cav', at: [1, 6], hp: 8, atk: 5, def: 2, flag: 'makhno', person: [tx('perekop.units.rmk.person.0'), 'semyon-karetnik'], skirmish: true,
                feat: { id: 'tachanka-wall', name: tx('perekop.units.rmk.feat.name'), kind: 'brace', def: 3, text: tx('perekop.units.rmk.feat.text'), history: tx('perekop.units.rmk.feat.history') } },
            { id: 'r52', tag: '52', side: 'red', name: tx('perekop.units.r52.name'), sub: tx('perekop.units.r52.sub'), kind: 'inf', at: [1, 7], hp: 10, atk: 4, def: 3 },
            { id: 'r1c', tag: tx('perekop.units.r1c.tag'), side: 'red', name: tx('perekop.units.r1c.name'), sub: tx('perekop.units.r1c.sub'), kind: 'cav', at: [0, 12], hp: 12, atk: 6, def: 2, need: 0, person: [tx('perekop.units.r1c.person.0'), 'semyon-budyonny'],
                feat: { id: 'konarmia-pursuit', name: tx('perekop.units.r1c.feat.name'), kind: 'charge', plus: 4, text: tx('perekop.units.r1c.feat.text'), history: tx('perekop.units.r1c.feat.history') } },
            { id: 'r2c', tag: tx('perekop.units.r2c.tag'), look: 'cossack', side: 'red', name: tx('perekop.units.r2c.name'), sub: tx('perekop.units.r2c.sub'), kind: 'cav', at: [0, 1], hp: 10, atk: 5, def: 2, card: 'mironov', person: [tx('perekop.units.r2c.person.0'), 'filipp-mironov'], arrive: 7,
                feat: { id: 'into-crimea', name: tx('perekop.units.r2c.feat.name'), kind: 'regroup', mv: 2, keeps: true, text: tx('perekop.units.r2c.feat.text'), history: tx('perekop.units.r2c.feat.history') } },
            { id: 'r30', tag: '30', side: 'red', name: tx('perekop.units.r30.name'), sub: tx('perekop.units.r30.sub'), kind: 'inf', at: [1, 11], hp: 10, atk: 4, def: 3 },
            { id: 'r30b', tag: tx('perekop.units.r30b.tag'), side: 'red', name: tx('perekop.units.r30b.name'), sub: tx('perekop.units.r30b.sub'), kind: 'inf', at: [1, 12], hp: 10, atk: 4, def: 3, need: 3 },
            { id: 'rtr', tag: tx('perekop.units.rtr.tag'), side: 'red', name: tx('perekop.units.rtr.name'), sub: tx('perekop.units.rtr.sub'), kind: 'art', rail: true, at: [0, 10], hp: 6, atk: 4, def: 2, railMv: 6, card: 'train' },
            { id: 'r4g', tag: tx('perekop.units.r4g.tag'), side: 'red', name: tx('perekop.units.r4g.name'), kind: 'art', at: [0, 11], hp: 7, atk: 5, def: 1 },
            { id: 'w1', tag: tx('perekop.units.w1.tag'), look: 'officer', side: 'white', name: tx('perekop.units.w1.name'), sub: tx('perekop.units.w1.sub'), kind: 'inf', at: [3, 1], hp: 13, atk: 4, def: 3, role: 'field', line: 'wall', reach: 1 },
            { id: 'w2', tag: tx('perekop.units.w2.tag'), look: 'officer', side: 'white', name: tx('perekop.units.w2.name'), sub: tx('perekop.units.w2.sub'), kind: 'inf', at: [3, 2], hp: 13, atk: 4, def: 3, role: 'field', line: 'wall', reach: 1 },
            { id: 'w2b', tag: tx('perekop.units.w2b.tag'), look: 'officer', side: 'white', name: tx('perekop.units.w2b.name'), sub: tx('perekop.units.w2b.sub'), kind: 'inf', at: [3, 3], hp: 11, atk: 3, def: 3, role: 'field', line: 'wall', reach: 1 },
            { id: 'wg', tag: tx('perekop.units.wg.tag'), side: 'white', name: tx('perekop.units.wg.name'), kind: 'art', at: [4, 2], hp: 8, atk: 4, def: 1, role: 'field', line: 'wall', reach: 1 },
            { id: 'w3', tag: tx('perekop.units.w3.tag'), look: 'cossack', side: 'white', name: tx('perekop.units.w3.name'), sub: tx('perekop.units.w3.sub'), kind: 'inf', at: [5, 7], hp: 11, atk: 3, def: 2, role: 'field', reach: 2 },
            // The guns on the Litovsky peninsula that cover the ford (the fog of the first two turns hides the crossing from them).
            { id: 'wlg', tag: tx('perekop.units.wlg.tag'), side: 'white', name: tx('perekop.units.wlg.name'), sub: tx('perekop.units.wlg.sub'), kind: 'heavyart', at: [5, 6], hp: 8, atk: 4, def: 1, role: 'field', reach: 0 },
            { id: 'w4', tag: tx('perekop.units.w4.tag'), side: 'white', name: tx('perekop.units.w4.name'), sub: tx('perekop.units.w4.sub'), kind: 'cav', at: [9, 6], hp: 13, atk: 6, def: 2, role: 'strike', person: [tx('perekop.units.w4.person.0'), 'ivan-barbovich'], gift: { id: 'barbovich', name: tx('perekop.units.w4.gift.name'), kind: 'pounce', rows: [5, 7], cols: [4, 9], plus: 3, who: [tx('perekop.units.w4.gift.who.0'), 'ivan-barbovich'],
            text: tx('perekop.units.w4.gift.text'),
            history: tx('perekop.units.w4.gift.history') } },
            { id: 'w5', tag: tx('perekop.units.w5.tag'), look: 'officer', side: 'white', name: tx('perekop.units.w5.name'), sub: tx('perekop.units.w5.sub'), kind: 'inf', at: [8, 2], hp: 13, atk: 4, def: 3, role: 'field', reach: 2 },
            { id: 'w6', tag: tx('perekop.units.w6.tag'), look: 'officer', side: 'white', name: tx('perekop.units.w6.name'), sub: tx('perekop.units.w6.sub'), kind: 'inf', at: [8, 5], hp: 12, atk: 4, def: 3, role: 'field', reach: 2 },
            { id: 'wc1', tag: tx('perekop.units.wc1.tag'), side: 'white', name: tx('perekop.units.wc1.name'), sub: tx('perekop.units.wc1.sub'), kind: 'inf', at: [7, 11], hp: 11, atk: 4, def: 3, role: 'field', line: 'chongar', reach: 1 },
            { id: 'wc2', tag: tx('perekop.units.wc2.tag'), side: 'white', name: tx('perekop.units.wc2.name'), sub: tx('perekop.units.wc2.sub'), kind: 'inf', at: [7, 12], hp: 11, atk: 3, def: 3, role: 'field', line: 'chongar', reach: 1 },
            { id: 'wcg', tag: tx('perekop.units.wcg.tag'), side: 'white', name: tx('perekop.units.wcg.name'), kind: 'art', at: [8, 11], hp: 8, atk: 4, def: 1, role: 'field', line: 'chongar', reach: 1 },
            // Dzhankoy held: the gap east of the Yushun line no longer opens on an empty railway junction.
            { id: 'wdz', tag: tx('perekop.units.wdz.tag'), side: 'white', name: tx('perekop.units.wdz.name'), sub: tx('perekop.units.wdz.sub'), kind: 'inf', at: [10, 10], hp: 13, atk: 4, def: 3, role: 'field', reach: 0 },
        ],
        summary: tx('perekop.summary'),
        brief: [
            tx('perekop.brief.0'),
        ],
        mission: {
            arrive: [
                [tx('perekop.mission.arrive.0.0'), tx('perekop.mission.arrive.0.1')],
            ],
            board: [
                [tx('perekop.mission.board.0.0'), tx('perekop.mission.board.0.1')],
                [tx('perekop.mission.board.1.0'), tx('perekop.mission.board.1.1')],
                [tx('perekop.mission.board.2.0'), tx('perekop.mission.board.2.1')],
                [tx('perekop.mission.board.3.0'), tx('perekop.mission.board.3.1')],
            ],
        },
        history: tx('perekop.history'),
    };

    // The war's afterword: the first text whose condition holds.
    const epilogue = {
        title: tx('epilogue.title'),
        scene: {
            picture: 'epilogue',
            witness: { as: tx('epilogue.scene.witness.as'), text: tx('epilogue.scene.witness.text'), src: [tx('epilogue.scene.witness.src.0'), D_('kronstadt-documents-1921')] },
        },
        texts: [
            { when: { flag: 'warsawTaken' }, text: tx('epilogue.texts.0.text') },
            { when: { stat: ['peasants', '>=', 40] }, text: tx('epilogue.texts.1.text') },
            { text: tx('epilogue.texts.2.text') },
        ],
        links: [[tx('epilogue.links.0.0'), E('kronstadt-1921')], [tx('epilogue.links.1.0'), T('antonovshchina')], [tx('epilogue.links.2.0'), T('nep')]],
    };

    // Simbirsk, 14–17 August 1918: Tukhachevsky's 1st Army
    // tries to take back the city Kappel took on 22 July, and Kappel,
    // back by steamer from Kazan, breaks its left flank; the army falls
    // back on Inza. History lost it, so only a win moves the front. Its
    // lesson is September's: the August attacks went in one by one and
    // were beaten one by one, and Kappel's brigade hunts the unit left
    // alone (role hunt, flank). Rows run north to south; the Reds come
    // from the west along the Inza railway, the Sviyaga runs before the
    // city and the Volga behind it. Terrain: . field, f wood, v a village,
    // T the Okhotnichya trenches, s the Sviyaga, B its railway bridge,
    // C the city, H the Venets heights, R the station, P the north wharf,
    // ~ the Volga.
    const simbirsk = {
        id: 'simbirsk', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'east', final: false,
        title: tx('simbirsk.title'), date: tx('simbirsk.date'),
        settle: tx('simbirsk.settle'), board: tx('simbirsk.board'), enemyName: tx('simbirsk.enemyName'),
        strikeNote: '',
        huntNote: tx('simbirsk.huntNote'),
        legend: [['steppe', tx('simbirsk.legend.0.1')], ['forest', tx('simbirsk.legend.1.1')], ['town', tx('simbirsk.legend.2.1')], ['trench', tx('simbirsk.legend.3.1')], ['stream', tx('simbirsk.legend.4.1')], ['bridge', tx('simbirsk.legend.5.1')], ['heights', tx('simbirsk.legend.6.1')], ['city', tx('simbirsk.legend.7.1')], ['docks', tx('simbirsk.legend.8.1')], ['river', tx('simbirsk.legend.9.1')]],
        // A battle history lost: as history when it is lost, the eastern
        // strength +3 when Simbirsk is taken.
        reward: { wonBy: 3 },
        stakes: tx('simbirsk.stakes'),
        map: [
            'f.....s..PP~',
            '...f..s.CC.~',
            '..v...s.CCH~',
            '.f....s.CCH~',
            '...v.fs.CCH~',
            'f.....s.R..~',
            '..vT..B..f.~',
            '.....fs....~',
            'f.....s..f.~',
        ],
        voices: [
            { when: 'start', unit: 'sgai', who: [tx('simbirsk.voices.start.who.0'), 'hayk-bzhishkyan'], text: tx('simbirsk.voices.start.text') },
            { when: 'start', unit: 'shq', who: [tx('simbirsk.voices.start.who.0#2'), 'tukhachevsky'], text: tx('simbirsk.voices.start.text#2') },
            { when: 'start', unit: 'wgeo', by: 'komuch', text: tx('simbirsk.voices.start.text#3') },
            { when: 'turn:2', unit: ['wkp', 'wkc'], who: [tx('simbirsk.voices.turn_2.who.0'), 'vladimir-kappel'], by: 'komuch', text: tx('simbirsk.voices.turn_2.text') },
            { when: 'feat:order', unit: 'shq', who: [tx('simbirsk.voices.feat_order.who.0'), 'tukhachevsky'], text: tx('simbirsk.voices.feat_order.text') },
            { when: 'feat:sabres', unit: 'ssmb', face: 'red-soldier', text: tx('simbirsk.voices.feat_sabres.text') },
            { when: 'goal', unit: ['sgai', 's2r', 'slat', 'sinz', 'spen'], face: 'red-soldier', text: tx('simbirsk.voices.goal.text') },
            { when: 'surrender', unit: ['sgai', 's2r', 'slat', 'sinz', 'spen'], face: 'red-soldier', text: tx('simbirsk.voices.surrender.text') },
            { when: 'feat:iron-division', unit: 'sgai', who: [tx('simbirsk.voices.feat_iron-division.who.0'), 'hayk-bzhishkyan'], text: tx('simbirsk.voices.feat_iron-division.text') },
        ],
        goals: [{ at: [5, 8], name: tx('simbirsk.goals.0.name') }],
        // The Inza line: Okhotnichya, the Sviyaga bridge, the city's station.
        rails: [[6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7], [5, 7], [5, 8], [5, 9], [5, 10]],
        towns: [[tx('simbirsk.towns.0.0'), 2, 2], [tx('simbirsk.towns.1.0'), 4, 3], [tx('simbirsk.towns.2.0'), 6, 2]],
        places: [[tx('simbirsk.places.0.0'), 7.4, 0.6], [tx('simbirsk.places.1.0'), 8, 6.05], [tx('simbirsk.places.2.0'), 8, 11], [tx('simbirsk.places.3.0'), 0.9, 8.5], [tx('simbirsk.places.4.0'), 2.1, 10], [tx('simbirsk.places.5.0'), 6, 10.1]],
        turnLimit: 7,
        par: 5,
        lines: {},
        sectors: {},
        terrain: {
            '.': { name: tx('simbirsk.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('simbirsk.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            v: { name: tx('simbirsk.terrain.v.name'), cost: 1, def: 1, cls: 'town' },
            T: { name: tx('simbirsk.terrain.T.name'), cost: 2, def: 2, fort: 'okhotnichya', cls: 'trench' },
            s: { name: tx('simbirsk.terrain.s.name'), cost: 3, def: -1, cls: 'stream' },
            B: { name: tx('simbirsk.terrain.B.name'), cost: 1, def: 0, cls: 'bridge' },
            C: { name: tx('simbirsk.terrain.C.name'), cost: 1, def: 1, cls: 'city' },
            H: { name: tx('simbirsk.terrain.H.name'), cost: 2, def: 2, fort: 'venets', cls: 'heights' },
            R: { name: tx('simbirsk.terrain.R.name'), cost: 1, def: 1, cls: 'town' },
            P: { name: tx('simbirsk.terrain.P.name'), cost: 1, def: 0, cls: 'docks' },
            '~': { name: tx('simbirsk.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
        },
        units: [
            // Tukhachevsky's field headquarters: no fighting unit, his
            // order is its worth.
            { id: 'shq', tag: tx('simbirsk.units.shq.tag'), pic: 'hq', side: 'red', name: tx('simbirsk.units.shq.name'), sub: tx('simbirsk.units.shq.sub'), kind: 'inf', at: [5, 0], hp: 6, atk: 2, def: 2, person: [tx('simbirsk.units.shq.person.0'), 'tukhachevsky'],
                feat: {
                    id: 'order', name: tx('simbirsk.units.shq.feat.name'), kind: 'order', plus: 2,
                    text: tx('simbirsk.units.shq.feat.text'),
                    history: tx('simbirsk.units.shq.feat.history'),
                } },
            // Gai's Simbirsk division: volunteers from the Volga towns,
            // eager and green (attack 5, defence 2).
            { id: 'sgai', tag: tx('simbirsk.units.sgai.tag'), side: 'red', name: tx('simbirsk.units.sgai.name'), sub: tx('simbirsk.units.sgai.sub'), kind: 'inf', at: [3, 0], hp: 11, atk: 5, def: 2, lead: true, person: [tx('simbirsk.units.sgai.person.0'), 'hayk-bzhishkyan'],
                feat: {
                    id: 'iron-division', name: tx('simbirsk.units.sgai.feat.name'), kind: 'again',
                    text: tx('simbirsk.units.sgai.feat.text'),
                    history: tx('simbirsk.units.sgai.feat.history'),
                } },
            { id: 's2r', tag: tx('simbirsk.units.s2r.tag'), side: 'red', name: tx('simbirsk.units.s2r.name'), sub: tx('simbirsk.units.s2r.sub'), kind: 'inf', at: [2, 0], hp: 10, atk: 5, def: 2 },
            // The Smolensk battery beat off the St George battalion with
            // its sabres on 8 August: a gun that stands to.
            { id: 'ssmb', tag: tx('simbirsk.units.ssmb.tag'), side: 'red', name: tx('simbirsk.units.ssmb.name'), sub: tx('simbirsk.units.ssmb.sub'), kind: 'art', at: [2, 1], hp: 7, atk: 5, def: 1,
                feat: {
                    id: 'sabres', name: tx('simbirsk.units.ssmb.feat.name'), kind: 'brace', def: 2,
                    text: tx('simbirsk.units.ssmb.feat.text'),
                    history: tx('simbirsk.units.ssmb.feat.history'),
                } },
            { id: 'slat', tag: tx('simbirsk.units.slat.tag'), side: 'red', name: tx('simbirsk.units.slat.name'), sub: tx('simbirsk.units.slat.sub'), kind: 'inf', at: [4, 1], hp: 9, atk: 5, def: 3 },
            { id: 'slen', tag: tx('simbirsk.units.slen.tag'), side: 'red', name: tx('simbirsk.units.slen.name'), sub: tx('simbirsk.units.slen.sub'), kind: 'art', rail: true, at: [6, 1], hp: 7, atk: 4, def: 2, railMv: 6 },
            { id: 'sinz', tag: tx('simbirsk.units.sinz.tag'), side: 'red', name: tx('simbirsk.units.sinz.name'), sub: tx('simbirsk.units.sinz.sub'), kind: 'inf', at: [8, 1], hp: 10, atk: 4, def: 3, need: 0 },
            { id: 'spen', tag: tx('simbirsk.units.spen.tag'), side: 'red', name: tx('simbirsk.units.spen.name'), sub: tx('simbirsk.units.spen.sub'), kind: 'inf', at: [8, 3], hp: 10, atk: 4, def: 3, need: 3 },
            // The People's Army: the St George battalion of officers that
            // marched in close order, the Holy Cup volunteers with their
            // banners, the posts at Otrada and Okhotnichya, the Czech
            // battalion at the station, the city's garrison and its guns.
            { id: 'wgeo', tag: tx('simbirsk.units.wgeo.tag'), look: 'officer', side: 'white', name: tx('simbirsk.units.wgeo.name'), sub: tx('simbirsk.units.wgeo.sub'), kind: 'inf', at: [2, 4], hp: 8, atk: 6, def: 2, role: 'field', reach: 9 },
            { id: 'wcup', tag: tx('simbirsk.units.wcup.tag'), side: 'white', name: tx('simbirsk.units.wcup.name'), sub: tx('simbirsk.units.wcup.sub'), kind: 'inf', at: [1, 4], hp: 4, atk: 3, def: 1, role: 'field', reach: 9 },
            { id: 'wotr', tag: tx('simbirsk.units.wotr.tag'), side: 'white', name: tx('simbirsk.units.wotr.name'), sub: tx('simbirsk.units.wotr.sub'), kind: 'inf', at: [4, 3], hp: 6, atk: 4, def: 2, role: 'field', reach: 2 },
            { id: 'wokh', tag: tx('simbirsk.units.wokh.tag'), side: 'white', name: tx('simbirsk.units.wokh.name'), sub: tx('simbirsk.units.wokh.sub'), kind: 'inf', at: [6, 3], hp: 7, atk: 4, def: 2, role: 'field', reach: 2 },
            { id: 'wcz', tag: tx('simbirsk.units.wcz.tag'), side: 'white', name: tx('simbirsk.units.wcz.name'), sub: tx('simbirsk.units.wcz.sub'), kind: 'inf', at: [5, 8], hp: 10, atk: 4, def: 3, role: 'field', reach: 0 },
            { id: 'wgar', tag: tx('simbirsk.units.wgar.tag'), side: 'white', name: tx('simbirsk.units.wgar.name'), sub: tx('simbirsk.units.wgar.sub'), kind: 'inf', at: [4, 8], hp: 6, atk: 3, def: 2, role: 'field', reach: 2 },
            // Kappel's brigade, back from Kazan by steamer on the 14th: it
            // hunts the unit left alone and strikes it 2 harder.
            { id: 'wkp', tag: tx('simbirsk.units.wkp.tag'), side: 'white', name: tx('simbirsk.units.wkp.name'), sub: tx('simbirsk.units.wkp.sub'), kind: 'shock', at: [0, 9], hp: 11, atk: 6, def: 3, role: 'field', wake: 2, flank: 2, person: [tx('simbirsk.units.wkp.person.0'), 'vladimir-kappel'], reach: 9, gift: { id: 'kappel-march', name: tx('simbirsk.units.wkp.gift.name'), kind: 'march', turn: 3, mv: 2, who: KAPPEL,
            text: tx('simbirsk.units.wkp.gift.text'),
            history: tx('simbirsk.units.wkp.gift.history') } },
            { id: 'wkc', tag: tx('simbirsk.units.wkc.tag'), side: 'white', name: tx('simbirsk.units.wkc.name'), sub: tx('simbirsk.units.wkc.sub'), kind: 'cav', at: [0, 10], hp: 6, atk: 5, def: 2, role: 'field', wake: 2, flank: 2, reach: 9 },
        ],
        summary: tx('simbirsk.summary'),
        brief: [
            tx('simbirsk.brief.0'),
            tx('simbirsk.brief.1'),
        ],
        mission: {
            result: [
                [tx('simbirsk.mission.result.0.0'), tx('simbirsk.mission.result.0.1')],
                [tx('simbirsk.mission.result.1.0'), tx('simbirsk.mission.result.1.1')],
            ],
            arrive: [
                [tx('simbirsk.mission.arrive.0.0'), tx('simbirsk.mission.arrive.0.1')],
            ],
            board: [
                [tx('simbirsk.mission.board.0.0'), tx('simbirsk.mission.board.0.1')],
                [tx('simbirsk.mission.board.1.0'), tx('simbirsk.mission.board.1.1')],
                [tx('simbirsk.mission.board.2.0'), tx('simbirsk.mission.board.2.1')],
            ],
        },
        history: tx('simbirsk.history'),
    };

    // Kazan, late August to 10 September 1918: Trotsky's train at
    // Sviyazhsk, the Volga flotilla on the river, the Whites holding the
    // city and Kappel's raiders loose on the right bank. Rows run north
    // (Kazan) to south (Sviyazhsk's bank). Terrain: . field, f wood,
    // ~ the Volga, B the Sviyazhsk railway bridge, S Sviyazhsk, K the city,
    // k the kremlin, P the wharves.
    const kazan = {
        id: 'kazan', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'east', final: false,
        scene: { picture: 'battle-kazan' },
        title: tx('kazan.title'), date: tx('kazan.date'),
        settle: tx('kazan.settle'), board: tx('kazan.board'),
        strikeNote: '',
        raidNote: tx('kazan.raidNote'),
        legend: [['steppe', tx('kazan.legend.0.1')], ['forest', tx('kazan.legend.1.1')], ['river', tx('kazan.legend.2.1')], ['bridge', tx('kazan.legend.3.1')], ['town', tx('kazan.legend.4.1')], ['heights', tx('kazan.legend.5.1')], ['city', tx('kazan.legend.6.1')], ['kremlin', tx('kazan.legend.7.1')], ['docks', tx('kazan.legend.8.1')]],
        // The season's eastern strength takes the battle's result: as
        // history went when Kazan is taken, a city further when it falls
        // within quick turns, two cities fewer when it is not.
        reward: { quick: 5, quickBy: 3, lostBy: -6 },
        map: [
            'ff..........',
            'f.....KKK...',
            '......KkK...',
            '......PPP...',
            '~~B~~~~~~~~~',
            '.S....HHH...',
            '.....ff.....',
            '............',
        ],
        voices: [
            { when: 'feat:arsk-storm', unit: 'k2a', who: [tx('kazan.voices.feat_arsk-storm.who.0'), 'vladimir-azin'], text: tx('kazan.voices.feat_arsk-storm.text') },
            { when: 'start', unit: ['ktr', 'k5l'], who: [tx('kazan.voices.start.who.0'), 'trotsky'], text: tx('kazan.voices.start.text'), src: [tx('kazan.voices.start.src.0'), TR(710)] },
            { when: 'start', unit: 'kfl', who: [tx('kazan.voices.start.who.0#2'), 'fyodor-raskolnikov'], text: tx('kazan.voices.start.text#2') },
            { when: 'start', unit: 'wkp', who: [tx('kazan.voices.start.who.0#3'), 'vladimir-kappel'], by: 'komuch', text: tx('kazan.voices.start.text#3') },
            { when: 'start', unit: 'wk2', by: 'czech', text: tx('kazan.voices.start.text#4') },
            { when: 'goal', unit: ['k5l', 'k2a', 'k5c', 'ksl'], face: 'red-soldier', text: tx('kazan.voices.goal.text') },
            { when: 'turn:6', unit: ['wk1', 'wk3', 'wk2'], by: 'komuch', text: tx('kazan.voices.turn_6.text') },
            { when: 'feat:night-raid', unit: 'kfl', who: [tx('kazan.voices.feat_night-raid.who.0'), 'fyodor-raskolnikov'], text: tx('kazan.voices.feat_night-raid.text') },
            { when: 'surrender', unit: ['k5l', 'k5c', 'ksl', 'k2a'], face: 'red-soldier', text: tx('kazan.voices.surrender.text') },
            { when: 'feat:sviyazhsk', unit: 'ktr', who: [tx('kazan.voices.feat_sviyazhsk.who.0'), 'trotsky'], text: tx('kazan.voices.feat_sviyazhsk.text') },
        ],
        goals: [{ at: [2, 7], name: tx('kazan.goals.0.name') }],
        // The Moscow–Kazan line: Sviyazhsk, its bridge over the Volga, Kazan.
        rails: [[5, 0], [5, 1], [5, 2], [4, 2], [3, 2], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6]],
        protect: { at: [5, 1], name: tx('kazan.protect.name') },
        towns: [[tx('kazan.towns.0.0'), 5, 1]],
        places: [[tx('kazan.places.0.0'), 0, 6.2], [tx('kazan.places.1.0'), 4, 4], [tx('kazan.places.2.0'), 4, 2.05], [tx('kazan.places.3.0'), 3, 9], [tx('kazan.places.4.0'), 0, 9.6], [tx('kazan.places.5.0'), 6, 7], [tx('kazan.places.6.0'), 7, 6]],
        turnLimit: 8,
        lines: {},
        sectors: {},
        terrain: {
            '.': { name: tx('kazan.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('kazan.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            '~': { name: tx('kazan.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            B: { name: tx('kazan.terrain.B.name'), cost: 1, def: 0, span: true, cls: 'bridge' },
            S: { name: tx('kazan.terrain.S.name'), cost: 1, def: 1, cls: 'town' },
            H: { name: tx('kazan.terrain.H.name'), cost: 2, def: 2, cls: 'heights' },
            K: { name: tx('kazan.terrain.K.name'), cost: 1, def: 1, cls: 'city' },
            k: { name: tx('kazan.terrain.k.name'), cost: 2, def: 2, fort: 'kremlin', cls: 'kremlin' },
            P: { name: tx('kazan.terrain.P.name'), cost: 1, def: 0, cls: 'docks' },
        },
        units: [
            { id: 'k5l', tag: tx('kazan.units.k5l.tag'), side: 'red', name: tx('kazan.units.k5l.name'), sub: tx('kazan.units.k5l.sub'), kind: 'inf', at: [5, 3], hp: 10, atk: 5, def: 3, lead: true },
            { id: 'k5c', tag: tx('kazan.units.k5c.tag'), side: 'red', name: tx('kazan.units.k5c.name'), sub: tx('kazan.units.k5c.sub'), kind: 'inf', at: [3, 2], hp: 10, atk: 4, def: 3 },
            { id: 'k5g', tag: tx('kazan.units.k5g.tag'), side: 'red', name: tx('kazan.units.k5g.name'), kind: 'art', at: [6, 1], hp: 7, atk: 5, def: 1 },
            { id: 'kfl', tag: tx('kazan.units.kfl.tag'), side: 'red', name: tx('kazan.units.kfl.name'), sub: tx('kazan.units.kfl.sub'), kind: 'flotilla', at: [4, 3], hp: 8, atk: 4, def: 2, person: [tx('kazan.units.kfl.person.0'), 'fyodor-raskolnikov'],
                feat: { id: 'night-raid', name: tx('kazan.units.kfl.feat.name'), kind: 'strike', plus: 3, text: tx('kazan.units.kfl.feat.text'), history: tx('kazan.units.kfl.feat.history') } },
            { id: 'ksl', tag: tx('kazan.units.ksl.tag'), look: 'sailor', side: 'red', name: tx('kazan.units.ksl.name'), sub: tx('kazan.units.ksl.sub'), kind: 'inf', at: [7, 3], hp: 9, atk: 5, def: 2, need: 0 },
            { id: 'k2a', tag: tx('kazan.units.k2a.tag'), side: 'red', name: tx('kazan.units.k2a.name'), sub: tx('kazan.units.k2a.sub'), kind: 'inf', at: [1, 11], hp: 10, atk: 5, def: 3, need: 3, person: [tx('kazan.units.k2a.person.0'), 'vladimir-azin'],
                feat: { id: 'arsk-storm', name: tx('kazan.units.k2a.feat.name'), kind: 'close', plus: 2, text: tx('kazan.units.k2a.feat.text'), history: tx('kazan.units.k2a.feat.history') } },
            { id: 'kcp', tag: tx('kazan.units.kcp.tag'), look: 'worker', side: 'red', name: tx('kazan.units.kcp.name'), sub: tx('kazan.units.kcp.sub'), kind: 'inf', at: [7, 1], hp: 8, atk: 4, def: 3, need: 6 },
            { id: 'ktr', tag: tx('kazan.units.ktr.tag'), side: 'red', name: tx('kazan.units.ktr.name'), sub: tx('kazan.units.ktr.sub'), kind: 'art', rail: true, at: [5, 1], hp: 6, atk: 4, def: 2, railMv: 6, card: 'train', person: [tx('kazan.units.ktr.person.0'), 'trotsky'],
                feat: {
                    id: 'sviyazhsk', name: tx('kazan.units.ktr.feat.name'), kind: 'rally', heal: 2, reach: 2,
                    text: tx('kazan.units.ktr.feat.text'),
                    history: tx('kazan.units.ktr.feat.history'),
                } },
            { id: 'wk1', tag: tx('kazan.units.wk1.tag'), side: 'white', name: tx('kazan.units.wk1.name'), sub: tx('kazan.units.wk1.sub'), kind: 'inf', at: [2, 7], hp: 10, atk: 4, def: 2, role: 'field', reach: 0 },
            { id: 'wk2', tag: tx('kazan.units.wk2.tag'), side: 'white', name: tx('kazan.units.wk2.name'), sub: tx('kazan.units.wk2.sub'), kind: 'inf', at: [2, 3], hp: 13, atk: 4, def: 3, role: 'hold', reach: 2 },
            { id: 'wk3', tag: tx('kazan.units.wk3.tag'), side: 'white', name: tx('kazan.units.wk3.name'), sub: tx('kazan.units.wk3.sub'), kind: 'inf', at: [2, 8], hp: 8, atk: 3, def: 2, role: 'field', reach: 2 },
            { id: 'wk4', tag: tx('kazan.units.wk4.tag'), side: 'white', name: tx('kazan.units.wk4.name'), kind: 'art', at: [3, 7], hp: 8, atk: 4, def: 1, role: 'field', reach: 1 },
            // The right bank across from Kazan, taken on 9 September.
            { id: 'wku', tag: tx('kazan.units.wku.tag'), side: 'white', name: tx('kazan.units.wku.name'), sub: tx('kazan.units.wku.sub'), kind: 'inf', at: [5, 7], hp: 8, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'wkp', tag: tx('kazan.units.wkp.tag'), side: 'white', name: tx('kazan.units.wkp.name'), sub: tx('kazan.units.wkp.sub'), kind: 'cav', at: [7, 7], hp: 13, atk: 7, def: 2, role: 'raid', person: [tx('kazan.units.wkp.person.0'), 'vladimir-kappel'], gift: { id: 'sviyazhsk-raid', name: tx('kazan.units.wkp.gift.name'), kind: 'march', turn: 2, mv: 2, who: KAPPEL,
            text: tx('kazan.units.wkp.gift.text'),
            history: tx('kazan.units.wkp.gift.history') } },
        ],
        summary: tx('kazan.summary'),
        brief: [
            tx('kazan.brief.0'),
            tx('kazan.brief.1'),
        ],
        mission: {
            result: [
                [tx('kazan.mission.result.0.0'), tx('kazan.mission.result.0.1')],
                [tx('kazan.mission.result.1.0'), tx('kazan.mission.result.1.1')],
            ],
            board: [
                [tx('kazan.mission.board.0.0'), tx('kazan.mission.board.0.1')],
                [tx('kazan.mission.board.1.0'), tx('kazan.mission.board.1.1')],
                [tx('kazan.mission.board.2.0'), tx('kazan.mission.board.2.1')],
            ],
        },
        history: tx('kazan.history'),
    };

    // Tsaritsyn, 15–25 October 1918: the Don Army's second
    // offensive at the city's ring railway. Mamontov's cavalry rides for the
    // station from the north, the Don infantry comes on from Voroponovo in
    // the west once it has gathered, and the south (Beketovka, Sarepta,
    // Tundutovo) is lost; Zhloba's Steel Division arrives in the Whites'
    // rear from the North Caucasus. A board to be held: keeping the station
    // through the last turn is history, retaking Sarepta wins sooner. Rows
    // run north (Kotluban) to south (Tundutovo), the Volga on the east.
    // Terrain: . steppe, b a balka (gully), T the defence belt, G the gun
    // works, C the city, t a station village, ~ the Volga.
    const tsaritsyn = {
        id: 'tsaritsyn', sides: SIDES, kinds: ARMS, ground: 'steppe', front: 'volga', final: false, outlast: true,
        scene: { picture: 'battle-tsaritsyn' },
        title: tx('tsaritsyn.title'), date: tx('tsaritsyn.date'),
        settle: tx('tsaritsyn.settle'), board: tx('tsaritsyn.board'), enemyName: tx('tsaritsyn.enemyName'),
        strikeNote: '',
        raidNote: tx('tsaritsyn.raidNote'),
        pushNote: tx('tsaritsyn.pushNote'),
        legend: [['steppe', tx('tsaritsyn.legend.0.1')], ['ravine', tx('tsaritsyn.legend.1.1')], ['trench', tx('tsaritsyn.legend.2.1')], ['works', tx('tsaritsyn.legend.3.1')], ['city', tx('tsaritsyn.legend.4.1')], ['town', tx('tsaritsyn.legend.5.1')], ['river', tx('tsaritsyn.legend.6.1')]],
        reward: { quick: 5, quickBy: 3, lostBy: -6 },
        map: [
            '....b.....~~',
            '..b......G~~',
            '.......T.C~~',
            '...b...T.C~~',
            '....b..TCC~~',
            '.....t.T..~~',
            '..b.....t.~~',
            '....b.....~~',
            '...b.....t~~',
            '.......t..~~',
        ],
        voices: [
            { when: 'feat:drive-off', unit: 'tdm', who: [tx('tsaritsyn.voices.feat_drive-off.who.0'), 'boris-dumenko'], text: tx('tsaritsyn.voices.feat_drive-off.text') },
            { when: 'start', unit: ['tvr', 'tkh'], who: [tx('tsaritsyn.voices.start.who.0'), 'stalin'], text: tx('tsaritsyn.voices.start.text'), src: [tx('tsaritsyn.voices.start.src.0'), ST('telegram_voroshilov')] },
            { when: 'start', unit: 'wd1', who: [tx('tsaritsyn.voices.start.who.0#2'), 'konstantin-mamontov'], by: 'don', text: tx('tsaritsyn.voices.start.text#2') },
            { when: 'start', unit: 'wmm', by: 'don', text: tx('tsaritsyn.voices.start.text#3') },
            { when: 'start', unit: 'tzh', who: [tx('tsaritsyn.voices.start.who.0#3'), 'dmitry-zhloba'], text: tx('tsaritsyn.voices.start.text#4') },
            { when: 'turn:3', unit: ['wd1', 'wd2'], by: 'don', text: tx('tsaritsyn.voices.turn_3.text') },
            { when: 'goal', unit: ['tzh', 'tdm', 'tlr', 'tkp'], face: 'red-soldier', text: tx('tsaritsyn.voices.goal.text') },
            { when: 'feat:massed-guns', unit: 'tku', who: [tx('tsaritsyn.voices.feat_massed-guns.who.0'), 'grigory-kulik'], text: tx('tsaritsyn.voices.feat_massed-guns.text') },
            { when: 'feat:long-march', unit: 'tzh', who: [tx('tsaritsyn.voices.feat_long-march.who.0'), 'dmitry-zhloba'], text: tx('tsaritsyn.voices.feat_long-march.text') },
            { when: 'feat:landing', unit: ['tlr', 'tfl'], face: 'red-soldier', text: tx('tsaritsyn.voices.feat_landing.text') },
            { when: 'feat:luhansk', unit: ['tlw', 'tvr'], who: [tx('tsaritsyn.voices.feat_luhansk.who.0'), 'voroshilov'], text: tx('tsaritsyn.voices.feat_luhansk.text') },
            { when: 'surrender', unit: ['tzh', 'tvr', 'tkh', 'tkp'], face: 'red-soldier', text: tx('tsaritsyn.voices.surrender.text') },
        ],
        goals: [{ at: [8, 9], name: tx('tsaritsyn.goals.0.name') }],
        // The line north to Kotluban and Povorino, the line west to
        // Voroponovo and Kalach, the line south to Sarepta and Tikhoretskaya,
        // and the ring between Sadovaya and Beketovka.
        rails: [[0, 7], [1, 7], [1, 8], [2, 8], [3, 8], [4, 8], [4, 9],
            [4, 7], [4, 6], [5, 6], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1], [5, 0],
            [5, 9], [6, 9], [7, 9], [8, 9], [9, 8], [9, 7],
            [5, 7], [6, 7], [6, 8]],
        protect: { at: [4, 9], name: tx('tsaritsyn.protect.name') },
        towns: [[tx('tsaritsyn.towns.0.0'), 5, 5], [tx('tsaritsyn.towns.1.0'), 6, 8], [tx('tsaritsyn.towns.2.0'), 9, 7]],
        places: [[tx('tsaritsyn.places.0.0'), 0, 5.6], [tx('tsaritsyn.places.1.0'), 0.6, 9], [tx('tsaritsyn.places.2.0'), 3.4, 7], [tx('tsaritsyn.places.3.0'), 6, 0.2], [tx('tsaritsyn.places.4.0'), 7, 10.5], [tx('tsaritsyn.places.5.0'), 9, 4.4]],
        turnLimit: 6,
        lines: {},
        sectors: {},
        terrain: {
            '.': { name: tx('tsaritsyn.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            b: { name: tx('tsaritsyn.terrain.b.name'), cost: 2, def: 1, cls: 'ravine' },
            T: { name: tx('tsaritsyn.terrain.T.name'), cost: 2, def: 2, fort: 'belt', cls: 'trench' },
            G: { name: tx('tsaritsyn.terrain.G.name'), cost: 1, def: 1, cls: 'works' },
            C: { name: tx('tsaritsyn.terrain.C.name'), cost: 1, def: 1, cls: 'city' },
            t: { name: tx('tsaritsyn.terrain.t.name'), cost: 1, def: 1, cls: 'town' },
            '~': { name: tx('tsaritsyn.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
        },
        units: [
            { id: 'tvr', tag: tx('tsaritsyn.units.tvr.tag'), side: 'red', name: tx('tsaritsyn.units.tvr.name'), sub: tx('tsaritsyn.units.tvr.sub'), kind: 'inf', at: [3, 8], hp: 10, atk: 4, def: 3, lead: true, person: [tx('tsaritsyn.units.tvr.person.0'), 'voroshilov'],
                feat: {
                    id: 'luhansk', name: tx('tsaritsyn.units.tvr.feat.name'), kind: 'muster',
                    unit: { id: 'tlw', tag: tx('tsaritsyn.units.tvr.feat.unit.tag'), name: tx('tsaritsyn.units.tvr.feat.unit.name'), sub: tx('tsaritsyn.units.tvr.feat.unit.sub'), kind: 'inf', hp: 6, atk: 4, def: 3, mv: 3 },
                    text: tx('tsaritsyn.units.tvr.feat.text'),
                    history: tx('tsaritsyn.units.tvr.feat.history'),
                } },
            { id: 'tkh', tag: tx('tsaritsyn.units.tkh.tag'), look: 'worker', side: 'red', name: tx('tsaritsyn.units.tkh.name'), sub: tx('tsaritsyn.units.tkh.sub'), kind: 'inf', at: [4, 9], hp: 9, atk: 4, def: 3 },
            { id: 'tkp', tag: tx('tsaritsyn.units.tkp.tag'), side: 'red', name: tx('tsaritsyn.units.tkp.name'), sub: tx('tsaritsyn.units.tkp.sub'), kind: 'inf', at: [5, 7], hp: 9, atk: 4, def: 3 },
            { id: 'tku', tag: tx('tsaritsyn.units.tku.tag'), side: 'red', name: tx('tsaritsyn.units.tku.name'), sub: tx('tsaritsyn.units.tku.sub'), kind: 'art', at: [4, 7], hp: 8, atk: 5, def: 1, person: [tx('tsaritsyn.units.tku.person.0'), 'grigory-kulik'],
                feat: { id: 'massed-guns', name: tx('tsaritsyn.units.tku.feat.name'), kind: 'barrage', plus: 3, text: tx('tsaritsyn.units.tku.feat.text'), history: tx('tsaritsyn.units.tku.feat.history') } },
            { id: 'tar', tag: tx('tsaritsyn.units.tar.tag'), side: 'red', name: tx('tsaritsyn.units.tar.name'), sub: tx('tsaritsyn.units.tar.sub'), kind: 'art', rail: true, at: [5, 6], hp: 7, atk: 4, def: 2, railMv: 6 },
            { id: 'tzh', tag: tx('tsaritsyn.units.tzh.tag'), side: 'red', name: tx('tsaritsyn.units.tzh.name'), sub: tx('tsaritsyn.units.tzh.sub'), kind: 'inf', at: [9, 2], hp: 12, atk: 6, def: 3, person: [tx('tsaritsyn.units.tzh.person.0'), 'dmitry-zhloba'],
                feat: { id: 'long-march', name: tx('tsaritsyn.units.tzh.feat.name'), kind: 'ride', mv: 3, text: tx('tsaritsyn.units.tzh.feat.text'), history: tx('tsaritsyn.units.tzh.feat.history') } },
            { id: 'tfl', tag: tx('tsaritsyn.units.tfl.tag'), side: 'red', name: tx('tsaritsyn.units.tfl.name'), sub: tx('tsaritsyn.units.tfl.sub'), kind: 'flotilla', at: [5, 10], hp: 7, atk: 4, def: 2, need: 0,
                feat: {
                    id: 'landing', name: tx('tsaritsyn.units.tfl.feat.name'), kind: 'muster',
                    unit: { id: 'tlr', tag: tx('tsaritsyn.units.tfl.feat.unit.tag'), name: tx('tsaritsyn.units.tfl.feat.unit.name'), sub: tx('tsaritsyn.units.tfl.feat.unit.sub'), kind: 'inf', hp: 7, atk: 4, def: 2, mv: 3 },
                    text: tx('tsaritsyn.units.tfl.feat.text'),
                    history: tx('tsaritsyn.units.tfl.feat.history'),
                } },
            { id: 'tdm', tag: tx('tsaritsyn.units.tdm.tag'), look: 'cossack', side: 'red', name: tx('tsaritsyn.units.tdm.name'), sub: tx('tsaritsyn.units.tdm.sub'), kind: 'cav', at: [2, 7], hp: 8, atk: 5, def: 2, need: 3, person: [tx('tsaritsyn.units.tdm.person.0'), 'boris-dumenko'],
                feat: { id: 'drive-off', name: tx('tsaritsyn.units.tdm.feat.name'), kind: 'rout', plus: 2, text: tx('tsaritsyn.units.tdm.feat.text'), history: tx('tsaritsyn.units.tdm.feat.history') } },
            { id: 'twk', tag: tx('tsaritsyn.units.twk.tag'), look: 'worker', side: 'red', name: tx('tsaritsyn.units.twk.name'), kind: 'inf', at: [1, 9], hp: 7, atk: 3, def: 3, need: 6 },
            { id: 'wmm', tag: tx('tsaritsyn.units.wmm.tag'), look: 'cossack', side: 'white', name: tx('tsaritsyn.units.wmm.name'), sub: tx('tsaritsyn.units.wmm.sub'), kind: 'cossack', at: [0, 3], hp: 12, atk: 6, def: 3, role: 'raid', person: [tx('tsaritsyn.units.wmm.person.0'), 'konstantin-mamontov'], gift: { id: 'mamontov', name: tx('tsaritsyn.units.wmm.gift.name'), kind: 'raider', vs: ['art'], plus: 2, who: [tx('tsaritsyn.units.wmm.gift.who.0'), 'konstantin-mamontov'],
            text: tx('tsaritsyn.units.wmm.gift.text'),
            history: tx('tsaritsyn.units.wmm.gift.history') } },
            { id: 'wd1', tag: tx('tsaritsyn.units.wd1.tag'), look: 'cossack', side: 'white', name: tx('tsaritsyn.units.wd1.name'), sub: tx('tsaritsyn.units.wd1.sub'), kind: 'inf', at: [5, 5], hp: 12, atk: 6, def: 3, role: 'push', wake: 3 },
            { id: 'wd2', tag: tx('tsaritsyn.units.wd2.tag'), look: 'cossack', side: 'white', name: tx('tsaritsyn.units.wd2.name'), sub: tx('tsaritsyn.units.wd2.sub'), kind: 'inf', at: [3, 5], hp: 12, atk: 6, def: 3, role: 'push', wake: 3 },
            { id: 'wda', tag: tx('tsaritsyn.units.wda.tag'), side: 'white', name: tx('tsaritsyn.units.wda.name'), kind: 'art', at: [4, 4], hp: 8, atk: 5, def: 2, role: 'field', reach: 1 },
            { id: 'wbk', tag: tx('tsaritsyn.units.wbk.tag'), side: 'white', name: tx('tsaritsyn.units.wbk.name'), sub: tx('tsaritsyn.units.wbk.sub'), kind: 'inf', at: [6, 8], hp: 10, atk: 5, def: 3, role: 'push', wake: 3 },
            { id: 'wtr', tag: tx('tsaritsyn.units.wtr.tag'), side: 'white', name: tx('tsaritsyn.units.wtr.name'), kind: 'art', rail: true, at: [7, 9], hp: 8, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'wsp', tag: tx('tsaritsyn.units.wsp.tag'), look: 'cossack', side: 'white', name: tx('tsaritsyn.units.wsp.name'), sub: tx('tsaritsyn.units.wsp.sub'), kind: 'inf', at: [8, 9], hp: 10, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'was', tag: tx('tsaritsyn.units.was.tag'), side: 'white', name: tx('tsaritsyn.units.was.name'), sub: tx('tsaritsyn.units.was.sub'), kind: 'inf', at: [9, 7], hp: 10, atk: 5, def: 3, role: 'field', reach: 2 },
            // The Don army's numbers as units, not as men heaped on a few (see dev_docs/civil-war-game.md).
            { id: 'wd3', tag: tx('tsaritsyn.units.wd3.tag'), look: 'cossack', side: 'white', name: tx('tsaritsyn.units.wd3.name'), sub: tx('tsaritsyn.units.wd3.sub'), kind: 'inf', at: [1, 5], hp: 12, atk: 6, def: 3, role: 'push', wake: 3 },
            { id: 'wd4', tag: tx('tsaritsyn.units.wd4.tag'), look: 'cossack', side: 'white', name: tx('tsaritsyn.units.wd4.name'), sub: tx('tsaritsyn.units.wd4.sub'), kind: 'inf', at: [7, 5], hp: 12, atk: 6, def: 3, role: 'push', wake: 3 },
            { id: 'wd5', tag: tx('tsaritsyn.units.wd5.tag'), look: 'cossack', side: 'white', name: tx('tsaritsyn.units.wd5.name'), sub: tx('tsaritsyn.units.wd5.sub'), kind: 'inf', at: [4, 0], hp: 12, atk: 6, def: 3, role: 'push', arrive: 4 },
        ],
        summary: tx('tsaritsyn.summary'),
        brief: [
            tx('tsaritsyn.brief.0'),
            tx('tsaritsyn.brief.1'),
        ],
        mission: {
            result: [
                [tx('tsaritsyn.mission.result.0.0'), tx('tsaritsyn.mission.result.0.1')],
                [tx('tsaritsyn.mission.result.1.0'), tx('tsaritsyn.mission.result.1.1')],
            ],
            arrive: [
                [tx('tsaritsyn.mission.arrive.0.0'), tx('tsaritsyn.mission.arrive.0.1')],
            ],
            board: [
                [tx('tsaritsyn.mission.board.0.0'), tx('tsaritsyn.mission.board.0.1')],
                [tx('tsaritsyn.mission.board.1.0'), tx('tsaritsyn.mission.board.1.1')],
                [tx('tsaritsyn.mission.board.2.0'), tx('tsaritsyn.mission.board.2.1')],
                [tx('tsaritsyn.mission.board.3.0'), tx('tsaritsyn.mission.board.3.1')],
            ],
        },
        history: tx('tsaritsyn.history'),
    };

    // Orel, 11–20 October 1919: Kutepov's corps has taken Orel and its
    // Kornilov shock regiment rides for Mtsensk on the road to Tula, while
    // the Latvian and Estonian shock group gathers west of the city against
    // its flank. Rows run north (Mtsensk, the 13th Army) to south (Kromy).
    // Terrain: . field, f wood, O the city of Orel (held as a position),
    // K Kromy, M Mtsensk.
    const orel = {
        id: 'orel', sides: SIDES, kinds: ARMS, ground: 'autumn', front: 'south', final: false,
        title: tx('orel.title'), date: tx('orel.date'),
        settle: tx('orel.settle'), board: tx('orel.board'),
        strikeNote: '',
        raidNote: tx('orel.raidNote'),
        legend: [['steppe', tx('orel.legend.0.1')], ['forest', tx('orel.legend.1.1')], ['city', tx('orel.legend.2.1')], ['town', tx('orel.legend.3.1')]],
        reward: { quick: 4, quickBy: 3, lostBy: -6 },
        map: [
            'ff......f.M.',
            'f..........f',
            'f....f......',
            '.....OOO....',
            'ff...OOO..f.',
            'f...........',
            '.K....ff....',
            'ff..........',
            '...f......ff',
        ],
        voices: [
            { when: 'feat:train-reserve', unit: 'otr', who: [tx('orel.voices.feat_train-reserve.who.0'), 'trotsky'], text: tx('orel.voices.feat_train-reserve.text') },
            { when: 'start', unit: ['wo1', 'wo2'], by: 'denikin', text: tx('orel.voices.start.text') },
            { when: 'start', unit: 'ol1', face: 'red-soldier', text: tx('orel.voices.start.text#2') },
            { when: 'start', unit: 'opr', who: [tx('orel.voices.start.who.0'), 'vitaly-primakov'], text: tx('orel.voices.start.text#3') },
            { when: 'start', unit: 'wok', by: 'denikin', text: tx('orel.voices.start.text#4') },
            { when: 'turned:orel', unit: ['wo1', 'wo2', 'wob', 'wd1'], by: 'denikin', text: tx('orel.voices.turned_orel.text') },
            { when: 'goal', unit: ['ol1', 'opv', 'o13a', 'oes'], face: 'red-soldier', text: tx('orel.voices.goal.text') },
            { when: 'feat:deep-raid', unit: 'opr', who: [tx('orel.voices.feat_deep-raid.who.0'), 'vitaly-primakov'], text: tx('orel.voices.feat_deep-raid.text') },
            { when: 'surrender', unit: ['ol1', 'oes', 'o13a', 'opv'], face: 'red-soldier', text: tx('orel.voices.surrender.text') },
        ],
        goals: [{ at: [4, 6], name: tx('orel.goals.0.name') }],
        // The Moscow–Kursk line from Mtsensk through Orel station south,
        // and the Bryansk line west from the city.
        rails: [[0, 10], [1, 10], [1, 9], [2, 9], [2, 8], [3, 8], [3, 7], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6],
            [3, 5], [2, 5], [2, 4], [2, 3], [2, 2], [2, 1], [2, 0]],
        protect: { at: [0, 10], name: tx('orel.protect.name') },
        towns: [[tx('orel.towns.0.0'), 0, 10], [tx('orel.towns.1.0'), 6, 1]],
        places: [[tx('orel.places.0.0'), 0, 4.5], [tx('orel.places.1.0'), 2.4, 6.2], [tx('orel.places.2.0'), 7, 0.2], [tx('orel.places.3.0'), 8, 5]],
        turnLimit: 6,
        // A Red unit south-east of the city cuts the road to Kursk behind
        // it, and the garrison's position falls to a trench; the garrison
        // holds on regardless (role hold), as the Kornilov division did.
        lines: {
            orel: { name: tx('orel.lines.orel.name'), rear: { rows: [5, 8], cols: [5, 9] }, label: [7, 5.1], fallback: [8, 6] },
        },
        sectors: {},
        terrain: {
            '.': { name: tx('orel.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('orel.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            O: { name: tx('orel.terrain.O.name'), cost: 1, def: 3, fort: 'orel', cls: 'city' },
            K: { name: tx('orel.terrain.K.name'), cost: 1, def: 1, cls: 'town' },
            M: { name: tx('orel.terrain.M.name'), cost: 1, def: 1, cls: 'town' },
        },
        units: [
            // (war-oob/orel.md) The shock group gathered north-west of Kromy, not west of the city.
            { id: 'ol1', tag: tx('orel.units.ol1.tag'), side: 'red', name: tx('orel.units.ol1.name'), sub: tx('orel.units.ol1.sub'), kind: 'inf', at: [4, 1], hp: 10, atk: 5, def: 3, lead: true },
            { id: 'oes', tag: tx('orel.units.oes.tag'), side: 'red', name: tx('orel.units.oes.name'), sub: tx('orel.units.oes.sub'), kind: 'inf', at: [5, 1], hp: 9, atk: 5, def: 3 },
            { id: 'opr', tag: tx('orel.units.opr.tag'), look: 'cossack', side: 'red', name: tx('orel.units.opr.name'), sub: tx('orel.units.opr.sub'), kind: 'cav', at: [5, 0], hp: 8, atk: 5, def: 2, person: [tx('orel.units.opr.person.0'), 'vitaly-primakov'],
                feat: { id: 'deep-raid', name: tx('orel.units.opr.feat.name'), kind: 'raid', mv: 3, text: tx('orel.units.opr.feat.text'), history: tx('orel.units.opr.feat.history'), flank: 3 } },
            { id: 'o13a', tag: tx('orel.units.o13a.tag'), side: 'red', name: tx('orel.units.o13a.name'), sub: tx('orel.units.o13a.sub'), kind: 'inf', at: [1, 6], hp: 10, atk: 4, def: 3 },
            { id: 'o13b', tag: tx('orel.units.o13b.tag'), side: 'red', name: tx('orel.units.o13b.name'), sub: tx('orel.units.o13b.sub'), kind: 'inf', at: [0, 10], hp: 9, atk: 4, def: 3 },
            { id: 'o13g', tag: tx('orel.units.o13g.tag'), side: 'red', name: tx('orel.units.o13g.name'), kind: 'art', at: [1, 7], hp: 7, atk: 5, def: 1 },
            { id: 'opv', tag: tx('orel.units.opv.tag'), side: 'red', name: tx('orel.units.opv.name'), sub: tx('orel.units.opv.sub'), kind: 'inf', at: [2, 5], hp: 9, atk: 4, def: 3, need: 3 },
            { id: 'otw', tag: tx('orel.units.otw.tag'), look: 'worker', side: 'red', name: tx('orel.units.otw.name'), sub: tx('orel.units.otw.sub'), kind: 'inf', at: [0, 7], hp: 8, atk: 4, def: 3, need: 6 },
            { id: 'otr', tag: tx('orel.units.otr.tag'), side: 'red', name: tx('orel.units.otr.name'), sub: tx('orel.units.otr.sub'), kind: 'art', rail: true, at: [2, 4], hp: 6, atk: 4, def: 2, railMv: 6, card: 'train', person: [tx('orel.units.otr.person.0'), 'trotsky'],
                feat: { id: 'train-reserve', name: tx('orel.units.otr.feat.name'), kind: 'rally', heal: 2, reach: 2, text: tx('orel.units.otr.feat.text'), history: tx('orel.units.otr.feat.history') } },
            { id: 'wo1', tag: tx('orel.units.wo1.tag'), look: 'officer', side: 'white', name: tx('orel.units.wo1.name'), sub: tx('orel.units.wo1.sub'), kind: 'inf', at: [3, 6], hp: 9, atk: 4, def: 3, role: 'field', reach: 2, gift: OFFICERS },
            { id: 'wo2', tag: tx('orel.units.wo2.tag'), look: 'officer', side: 'white', name: tx('orel.units.wo2.name'), sub: tx('orel.units.wo2.sub'), kind: 'inf', at: [4, 6], hp: 9, atk: 4, def: 3, role: 'field', reach: 0, gift: OFFICERS },
            // The station is ringed: the third regiment west of it.
            { id: 'wo3', tag: tx('orel.units.wo3.tag'), look: 'officer', side: 'white', name: tx('orel.units.wo3.name'), sub: tx('orel.units.wo3.sub'), kind: 'inf', at: [4, 5], hp: 9, atk: 4, def: 3, role: 'field', reach: 2, gift: OFFICERS },
            { id: 'wo4', tag: tx('orel.units.wo4.tag'), look: 'officer', side: 'white', name: tx('orel.units.wo4.name'), sub: tx('orel.units.wo4.sub'), kind: 'inf', at: [4, 7], hp: 9, atk: 4, def: 3, role: 'field', reach: 2 },
            { id: 'wob', tag: tx('orel.units.wob.tag'), side: 'white', name: tx('orel.units.wob.name'), kind: 'art', at: [3, 7], hp: 5, atk: 4, def: 1, role: 'field', reach: 1 },
            // (war-oob/orel.md) The Kornilov regiments took Orel on 13 October behind armoured trains, up the Kursk line.
            { id: 'wbt', tag: tx('orel.units.wbt.tag'), side: 'white', name: tx('orel.units.wbt.name'), sub: tx('orel.units.wbt.sub'), kind: 'art', rail: true, at: [6, 6], hp: 7, atk: 4, def: 3, railMv: 4, role: 'field', reach: 1 },
            { id: 'wok', tag: tx('orel.units.wok.tag'), look: 'officer', side: 'white', name: tx('orel.units.wok.name'), sub: tx('orel.units.wok.sub'), kind: 'shock', at: [3, 9], hp: 8, atk: 5, def: 2, role: 'raid', gift: OFFICERS },
            { id: 'wd1', tag: tx('orel.units.wd1.tag'), look: 'officer', side: 'white', name: tx('orel.units.wd1.name'), sub: tx('orel.units.wd1.sub'), kind: 'inf', at: [5, 3], hp: 9, atk: 4, def: 3, role: 'field', reach: 2 },
            { id: 'wd2', tag: tx('orel.units.wd2.tag'), look: 'officer', side: 'white', name: tx('orel.units.wd2.name'), sub: tx('orel.units.wd2.sub'), kind: 'inf', at: [6, 1], hp: 7, atk: 4, def: 3, role: 'field', reach: 2 },
        ],
        summary: tx('orel.summary'),
        brief: [
            tx('orel.brief.0'),
            tx('orel.brief.1'),
        ],
        mission: {
            result: [
                [tx('orel.mission.result.0.0'), tx('orel.mission.result.0.1')],
                [tx('orel.mission.result.1.0'), tx('orel.mission.result.1.1')],
            ],
            board: [
                [tx('orel.mission.board.0.0'), tx('orel.mission.board.0.1')],
                [tx('orel.mission.board.1.0'), tx('orel.mission.board.1.1')],
            ],
        },
        history: tx('orel.history'),
    };

    // Ufa, 7–9 June 1919: Frunze's Turkestan Army at the Belaya. Chapayev's
    // 25th Division crosses by night at Krasny Yar, north of the city and
    // clear of its works, in boats, on rafts and in two steamers and a barge
    // the cavalry had taken; White planes catch Frunze and Chapayev on the
    // bridgehead on the 8th; the Whites counterattack it on the 9th, and
    // that evening the division is in Ufa. Rows run north (Krasny Yar) to
    // south; the Reds hold the west bank. Terrain: . field, f wood, ~ the
    // Belaya, x the Krasny Yar crossing (boats and rafts), p the sappers'
    // pontoon bridge, b the blown
    // railway bridge, T the east bank's trenches, t a village, U the city.
    const ufa = {
        id: 'ufa', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'east', final: false,
        scene: { picture: 'battle-ufa' },
        title: tx('ufa.title'), date: tx('ufa.date'),
        settle: tx('ufa.settle'), board: tx('ufa.board'),
        strikeNote: '',
        raidNote: tx('ufa.raidNote'),
        legend: [['steppe', tx('ufa.legend.0.1')], ['forest', tx('ufa.legend.1.1')], ['river', tx('ufa.legend.2.1')], ['crossing', tx('ufa.legend.3.1')], ['pontoon', tx('ufa.legend.4.1')], ['blown', tx('ufa.legend.5.1')], ['trench', tx('ufa.legend.6.1')], ['town', tx('ufa.legend.7.1')], ['city', tx('ufa.legend.8.1')]],
        reward: { quick: 6, quickBy: 3, lostBy: -6 },
        map: [
            'f...x.....f.',
            '..f.xt....f.',
            '....p.......',
            '.f..~..f....',
            '....~T......',
            '....~T..UUU.',
            '....bT..UUU.',
            '.f..~T..UUU.',
            '....~...f...',
        ],
        // The planes over the bridgehead on 8 June (the end of the second White turn).
        air: { turn: 2, units: ['u25', 'u73'], atk: 3 },
        voices: [
            { when: 'feat:chapayev-leads', unit: 'u25', who: [tx('ufa.voices.feat_chapayev-leads.who.0'), 'vasily-chapayev'], text: tx('ufa.voices.feat_chapayev-leads.text') },
            { when: 'start', unit: 'u25', who: [tx('ufa.voices.start.who.0'), 'vasily-chapayev'], text: tx('ufa.voices.start.text') },
            { when: 'start', unit: 'u73', who: [tx('ufa.voices.start.who.0#2'), 'ivan-kutyakov'], text: tx('ufa.voices.start.text#2') },
            { when: 'start', unit: ['wf1', 'wf2'], by: 'kolchak', text: tx('ufa.voices.start.text#3') },
            { when: 'air', unit: 'u25', who: [tx('ufa.voices.air.who.0'), 'frunze'], text: tx('ufa.voices.air.text') },
            { when: 'air', unit: 'u25', who: [tx('ufa.voices.air.who.0#2'), 'vasily-chapayev'], text: tx('ufa.voices.air.text#2') },
            { when: 'turn:4', unit: ['wstu', 'w8b'], by: 'kolchak', text: tx('ufa.voices.turn_4.text') },
            { when: 'turn:4', unit: ['u220', 'u217', 'u25'], face: 'red-soldier', text: tx('ufa.voices.turn_4.text#2') },
            { when: 'feat:steamers', unit: 'u73', who: [tx('ufa.voices.feat_steamers.who.0'), 'ivan-kutyakov'], text: tx('ufa.voices.feat_steamers.text') },
            { when: 'feat:volley', unit: 'u220', face: 'red-soldier', text: tx('ufa.voices.feat_volley.text') },
            { when: 'goal', unit: ['u217', 'u220', 'u73', 'u25', 'u31'], face: 'red-soldier', text: tx('ufa.voices.goal.text') },
            { when: 'surrender', unit: ['u217', 'u220', 'u73', 'u31'], face: 'red-soldier', text: tx('ufa.voices.surrender.text') },
        ],
        goals: [{ at: [6, 9], name: tx('ufa.goals.0.name') }],
        // The Samara–Zlatoust line comes to the blown bridge on the west bank.
        rails: [[6, 0], [6, 1], [6, 2], [6, 3]],
        protect: { at: [1, 5], name: tx('ufa.protect.name') },
        towns: [[tx('ufa.towns.0.0'), 1, 5]],
        places: [[tx('ufa.places.0.0'), 1, 2.4], [tx('ufa.places.1.0'), 8, 3.75], [tx('ufa.places.2.0'), 0, 4.05], [tx('ufa.places.3.0'), 2, 4.05], [tx('ufa.places.4.0'), 6, 3.2], [tx('ufa.places.5.0'), 4, 8.2], [tx('ufa.places.6.0'), 8, 0.1], [tx('ufa.places.7.0'), 8, 9.4]],
        turnLimit: 8,
        lines: {},
        sectors: {},
        terrain: {
            '.': { name: tx('ufa.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('ufa.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            '~': { name: tx('ufa.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            x: { name: tx('ufa.terrain.x.name'), cost: 3, def: -1, cls: 'crossing' },
            p: { name: tx('ufa.terrain.p.name'), cost: 2, def: -1, cls: 'pontoon' },
            b: { name: tx('ufa.terrain.b.name'), cost: 99, def: 0, cls: 'blown' },
            T: { name: tx('ufa.terrain.T.name'), cost: 2, def: 2, fort: 'belaya', cls: 'trench' },
            t: { name: tx('ufa.terrain.t.name'), cost: 1, def: 1, cls: 'town' },
            U: { name: tx('ufa.terrain.U.name'), cost: 1, def: 1, cls: 'city' },
        },
        units: [
            { id: 'u73', tag: tx('ufa.units.u73.tag'), side: 'red', name: tx('ufa.units.u73.name'), sub: tx('ufa.units.u73.sub'), kind: 'inf', at: [2, 2], hp: 10, atk: 5, def: 3, person: [tx('ufa.units.u73.person.0'), 'ivan-kutyakov'],
                feat: {
                    id: 'steamers', name: tx('ufa.units.u73.feat.name'), kind: 'ferry', mv: 2,
                    text: tx('ufa.units.u73.feat.text'),
                    history: tx('ufa.units.u73.feat.history'),
                } },
            { id: 'u217', tag: '217', side: 'red', name: tx('ufa.units.u217.name'), sub: tx('ufa.units.u217.sub'), kind: 'inf', at: [1, 1], hp: 10, atk: 4, def: 3 },
            { id: 'u220', tag: '220', side: 'red', name: tx('ufa.units.u220.name'), sub: tx('ufa.units.u220.sub'), kind: 'inf', at: [0, 2], hp: 10, atk: 5, def: 3, need: 0,
                feat: {
                    id: 'volley', name: tx('ufa.units.u220.feat.name'), kind: 'strike', plus: 3,
                    text: tx('ufa.units.u220.feat.text'),
                    history: tx('ufa.units.u220.feat.history'),
                } },
            { id: 'u25', tag: tx('ufa.units.u25.tag'), look: 'cossack', side: 'red', name: tx('ufa.units.u25.name'), sub: tx('ufa.units.u25.sub'), kind: 'cav', at: [3, 0], hp: 8, atk: 5, def: 2, lead: true, person: [tx('ufa.units.u25.person.0'), 'vasily-chapayev'],
                feat: { id: 'chapayev-leads', name: tx('ufa.units.u25.feat.name'), kind: 'drive', cost: 1, keeps: true, text: tx('ufa.units.u25.feat.text'), history: tx('ufa.units.u25.feat.history') } },
            { id: 'u25g', tag: tx('ufa.units.u25g.tag'), side: 'red', name: tx('ufa.units.u25g.name'), kind: 'art', at: [3, 2], hp: 7, atk: 5, def: 1 },
            { id: 'u31', tag: '31', side: 'red', name: tx('ufa.units.u31.name'), sub: tx('ufa.units.u31.sub'), kind: 'inf', at: [2, 1], hp: 10, atk: 4, def: 3, need: 3 },
            { id: 'u24', tag: '24', side: 'red', name: tx('ufa.units.u24.name'), sub: tx('ufa.units.u24.sub'), kind: 'art', at: [7, 3], hp: 10, atk: 5, def: 3, need: 6 },
            { id: 'utr', tag: tx('ufa.units.utr.tag'), side: 'red', name: tx('ufa.units.utr.name'), sub: tx('ufa.units.utr.sub'), kind: 'art', rail: true, at: [6, 1], hp: 6, atk: 4, def: 2, railMv: 6, card: 'train' },
            { id: 'wpost', tag: tx('ufa.units.wpost.tag'), side: 'white', name: tx('ufa.units.wpost.name'), sub: tx('ufa.units.wpost.sub'), kind: 'inf', at: [1, 6], hp: 4, atk: 3, def: 2, role: 'field', reach: 2 },
            { id: 'wf1', tag: tx('ufa.units.wf1.tag'), side: 'white', name: tx('ufa.units.wf1.name'), sub: tx('ufa.units.wf1.sub'), kind: 'inf', at: [5, 5], hp: 9, atk: 4, def: 3, role: 'field', reach: 2 },
            { id: 'wf2', tag: tx('ufa.units.wf2.tag'), side: 'white', name: tx('ufa.units.wf2.name'), sub: tx('ufa.units.wf2.sub'), kind: 'inf', at: [7, 5], hp: 8, atk: 4, def: 3, role: 'field', reach: 2 },
            { id: 'wbat', tag: tx('ufa.units.wbat.tag'), side: 'white', name: tx('ufa.units.wbat.name'), kind: 'art', at: [5, 8], hp: 5, atk: 4, def: 1, role: 'field', reach: 1, gift: { id: 'ufa-guns', name: tx('ufa.units.wbat.gift.name'), kind: 'snipe', range: 3, from: 5, plus: 2, who: [tx('ufa.units.wbat.gift.who.0'), 'sergei-voitsekhovsky'],
            text: tx('ufa.units.wbat.gift.text'),
            history: tx('ufa.units.wbat.gift.history') } },
            { id: 'wcity', tag: tx('ufa.units.wcity.tag'), side: 'white', name: tx('ufa.units.wcity.name'), sub: tx('ufa.units.wcity.sub'), kind: 'inf', at: [6, 9], hp: 8, atk: 4, def: 3, role: 'field', reach: 0 },
            { id: 'wstu', tag: tx('ufa.units.wstu.tag'), side: 'white', name: tx('ufa.units.wstu.name'), sub: tx('ufa.units.wstu.sub'), kind: 'inf', at: [4, 9], hp: 5, atk: 3, def: 1, role: 'raid', wake: 4 },
            { id: 'w8b', tag: tx('ufa.units.w8b.tag'), side: 'white', name: tx('ufa.units.w8b.name'), sub: tx('ufa.units.w8b.sub'), kind: 'inf', at: [3, 10], hp: 8, atk: 3, def: 2, role: 'raid', wake: 4 },
            { id: 'wcos', tag: tx('ufa.units.wcos.tag'), look: 'cossack', side: 'white', name: tx('ufa.units.wcos.name'), sub: tx('ufa.units.wcos.sub'), kind: 'cossack', at: [0, 11], hp: 7, atk: 4, def: 2, role: 'raid', wake: 4 },
        ],
        summary: tx('ufa.summary'),
        brief: [
            tx('ufa.brief.0'),
            tx('ufa.brief.1'),
        ],
        mission: {
            result: [
                [tx('ufa.mission.result.0.0'), tx('ufa.mission.result.0.1')],
                [tx('ufa.mission.result.1.0'), tx('ufa.mission.result.1.1')],
            ],
            arrive: [
                [tx('ufa.mission.arrive.0.0'), tx('ufa.mission.arrive.0.1')],
            ],
            board: [
                [tx('ufa.mission.board.0.0'), tx('ufa.mission.board.0.1')],
                [tx('ufa.mission.board.1.0'), tx('ufa.mission.board.1.1')],
            ],
        },
        history: tx('ufa.history'),
    };

    // Warsaw, 13–17 August 1920 (the march on Warsaw): the 16th
    // Army takes Radzymin and strikes at the Praga bridgehead across the
    // Vistula from the city, while south of the woods and marshes the thin
    // Mozyr Group holds the Western Front's flank alone and Piłsudski
    // gathers a strike group on the Wieprz. Rows run north (Modlin, the
    // Wkra) to south (the Wieprz); the Vistula runs down the west, Warsaw
    // beyond it. Terrain: . field, f wood, ~ the Vistula, B the bridge,
    // W Warsaw, P the Praga bridgehead, R Radzymin, m woods and marshes,
    // G Garwolin.
    // Narrow by design: only the 1st Cavalry Army (the konarmia card) can
    // reach Garwolin before the strike group wakes, so without it the flank
    // falls at the end of turn 2; and the bridge wants every division the
    // front can bring (need) by turn 5.
    const warsaw = {
        id: 'warsaw', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'west', final: false,
        scene: { picture: 'battle-warsaw', witness: { who: [tx('warsaw.scene.witness.who.0'), 'babel'], text: tx('warsaw.scene.witness.text'), src: [tx('warsaw.scene.witness.src.0'), D_('babel-cavalry-diary-1920') + '#entry-43'] } },
        when: { choice: 'warsaw' },
        title: tx('warsaw.title'), date: tx('warsaw.date'),
        settle: tx('warsaw.settle'), board: tx('warsaw.board'), enemyName: tx('warsaw.enemyName'),
        strikeNote: '',
        pushNote: tx('warsaw.pushNote'),
        stakes: tx('warsaw.stakes'),
        outcome: { won: tx('warsaw.outcome.won'), lost: tx('warsaw.outcome.lost') },
        legend: [['steppe', tx('warsaw.legend.0.1')], ['forest', tx('warsaw.legend.1.1')], ['river', tx('warsaw.legend.2.1')], ['bridge', tx('warsaw.legend.3.1')], ['trench', tx('warsaw.legend.4.1')], ['town', tx('warsaw.legend.5.1')], ['city', tx('warsaw.legend.6.1')]],
        map: [
            '.f~.....f....',
            '..~..........',
            'W.~..R.......',
            'WW~P.........',
            'WWBP.........',
            'WW~P.........',
            '..~mmmmmmmmmm',
            '..~mmmmmmmmmm',
            '..~..........',
            '..~..G.......',
            '..~..........',
        ],
        voices: [
            // Tukhachevsky led the Western Front from Minsk, some 500 km away; the Mozyr Group could not even tell his staff of the Polish blow.
            { when: 'start', unit: 'r27', who: [tx('warsaw.voices.start.who.0'), 'tukhachevsky'], via: tx('warsaw.voices.start.via'), text: tx('warsaw.voices.start.text') },
            { when: 'start', unit: 'r27', face: 'red-soldier', text: tx('warsaw.voices.start.text#2') },
            { when: 'start', unit: ['wp2', 'wp1'], by: 'poland', text: tx('warsaw.voices.start.text#3') },
            { when: 'start', unit: 'r57', face: 'red-soldier', text: tx('warsaw.voices.start.text#4') },
            { when: 'start', unit: 'r1c', who: [tx('warsaw.voices.start.who.0#2'), 'semyon-budyonny'], text: tx('warsaw.voices.start.text#5') },
            { when: 'turn:3', unit: ['wl1', 'wl3', 'wcv'], who: [tx('warsaw.voices.turn_3.who.0'), 'jozef-pilsudski'], by: 'poland', text: tx('warsaw.voices.turn_3.text') },
            { when: 'turn:5', unit: ['r27', 'r21', 'r2', 'r10'], face: 'red-soldier', text: tx('warsaw.voices.turn_5.text') },
            { when: 'feat:konarmia-charge', unit: 'r1c', who: [tx('warsaw.voices.feat_konarmia-charge.who.0'), 'semyon-budyonny'], text: tx('warsaw.voices.feat_konarmia-charge.text') },
            { when: 'goal', unit: ['r27', 'r21', 'r2', 'r10', 'r8'], face: 'red-soldier', text: tx('warsaw.voices.goal.text') },
            { when: 'surrender', unit: ['r27', 'r21', 'r2', 'r10', 'r1c'], face: 'red-soldier', text: tx('warsaw.voices.surrender.text') },
        ],
        goals: [{ at: [4, 1], name: tx('warsaw.goals.0.name') }],
        // The Warsaw–Brest railway from Praga station east.
        rails: [[4, 4], [4, 5], [4, 6], [4, 7], [4, 8], [4, 9], [4, 10], [4, 11], [4, 12]],
        protect: { at: [9, 5], name: tx('warsaw.protect.name') },
        towns: [[tx('warsaw.towns.0.0'), 2, 5], [tx('warsaw.towns.1.0'), 9, 5]],
        places: [[tx('warsaw.places.0.0'), 0, 3.1], [tx('warsaw.places.1.0'), 8, 2.05], [tx('warsaw.places.2.0'), 1.4, 0.1], [tx('warsaw.places.3.0'), 2.4, 3.05], [tx('warsaw.places.4.0'), 6, 7], [tx('warsaw.places.5.0'), 3, 10.5], [tx('warsaw.places.6.0'), 10, 9.4]],
        turnLimit: 6,
        par: 5,
        lines: {},
        sectors: {},
        terrain: {
            '.': { name: tx('warsaw.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('warsaw.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            '~': { name: tx('warsaw.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            B: { name: tx('warsaw.terrain.B.name'), cost: 1, def: 0, cls: 'bridge' },
            W: { name: tx('warsaw.terrain.W.name'), cost: 1, def: 1, cls: 'city' },
            P: { name: tx('warsaw.terrain.P.name'), cost: 1, def: 1, fort: 'praga', cls: 'trench' },
            R: { name: tx('warsaw.terrain.R.name'), cost: 1, def: 1, cls: 'town' },
            m: { name: tx('warsaw.terrain.m.name'), cost: 3, def: 1, cls: 'forest' },
            G: { name: tx('warsaw.terrain.G.name'), cost: 1, def: 1, cls: 'town' },
        },
        units: [
            { id: 'r27', tag: '27', side: 'red', name: tx('warsaw.units.r27.name'), sub: tx('warsaw.units.r27.sub'), kind: 'inf', at: [2, 6], hp: 10, atk: 5, def: 3, lead: true },
            { id: 'r21', tag: '21', side: 'red', name: tx('warsaw.units.r21.name'), sub: tx('warsaw.units.r21.sub'), kind: 'inf', at: [3, 7], hp: 10, atk: 4, def: 3, need: 0 },
            { id: 'r2', tag: '2', side: 'red', name: tx('warsaw.units.r2.name'), sub: tx('warsaw.units.r2.sub'), kind: 'inf', at: [4, 6], hp: 10, atk: 4, def: 3, need: 0 },
            { id: 'r10', tag: '10', side: 'red', name: tx('warsaw.units.r10.name'), sub: tx('warsaw.units.r10.sub'), kind: 'inf', at: [5, 7], hp: 10, atk: 4, def: 3, need: 0 },
            { id: 'r16g', tag: tx('warsaw.units.r16g.tag'), side: 'red', name: tx('warsaw.units.r16g.name'), kind: 'art', at: [4, 7], hp: 7, atk: 5, def: 1 },
            { id: 'rhg', tag: tx('warsaw.units.rhg.tag'), side: 'red', name: tx('warsaw.units.rhg.name'), kind: 'art', at: [5, 8], hp: 7, atk: 5, def: 1, need: 3 },
            { id: 'r8', tag: '8', side: 'red', name: tx('warsaw.units.r8.name'), sub: tx('warsaw.units.r8.sub'), kind: 'inf', at: [3, 8], hp: 10, atk: 4, def: 3, need: 6 },
            { id: 'rtr', tag: tx('warsaw.units.rtr.tag'), side: 'red', name: tx('warsaw.units.rtr.name'), sub: tx('warsaw.units.rtr.sub'), kind: 'art', rail: true, at: [4, 8], hp: 6, atk: 4, def: 2, railMv: 6, card: 'train' },
            { id: 'r57', tag: tx('warsaw.units.r57.tag'), side: 'red', name: tx('warsaw.units.r57.name'), sub: tx('warsaw.units.r57.sub'), kind: 'inf', at: [9, 5], hp: 4, atk: 3, def: 2 },
            { id: 'r1c', tag: tx('warsaw.units.r1c.tag'), side: 'red', name: tx('warsaw.units.r1c.name'), sub: tx('warsaw.units.r1c.sub'), kind: 'cav', at: [8, 12], hp: 16, atk: 7, def: 3, card: 'konarmia', person: [tx('warsaw.units.r1c.person.0'), 'semyon-budyonny'],
                feat: {
                    id: 'konarmia-charge', name: tx('warsaw.units.r1c.feat.name'), kind: 'charge', plus: 4,
                    text: tx('warsaw.units.r1c.feat.text'),
                    history: tx('warsaw.units.r1c.feat.history'),
                } },
            { id: 'wrz', tag: tx('warsaw.units.wrz.tag'), side: 'white', name: tx('warsaw.units.wrz.name'), sub: tx('warsaw.units.wrz.sub'), kind: 'inf', at: [2, 5], hp: 8, atk: 4, def: 3, role: 'hold' },
            { id: 'wp1', tag: tx('warsaw.units.wp1.tag'), side: 'white', name: tx('warsaw.units.wp1.name'), sub: tx('warsaw.units.wp1.sub'), kind: 'inf', at: [3, 3], hp: 9, atk: 4, def: 3, role: 'hold' },
            { id: 'wp2', tag: tx('warsaw.units.wp2.tag'), side: 'white', name: tx('warsaw.units.wp2.name'), sub: tx('warsaw.units.wp2.sub'), kind: 'inf', at: [4, 3], hp: 10, atk: 4, def: 3, role: 'hold' },
            { id: 'wwa', tag: tx('warsaw.units.wwa.tag'), side: 'white', name: tx('warsaw.units.wwa.name'), sub: tx('warsaw.units.wwa.sub'), kind: 'inf', at: [4, 1], hp: 10, atk: 3, def: 2, role: 'hold' },
            { id: 'wart', tag: tx('warsaw.units.wart.tag'), side: 'white', name: tx('warsaw.units.wart.name'), kind: 'art', at: [3, 1], hp: 6, atk: 3, def: 2, role: 'hold' },
            { id: 'w5', tag: tx('warsaw.units.w5.tag'), side: 'white', name: tx('warsaw.units.w5.name'), sub: tx('warsaw.units.w5.sub'), kind: 'inf', at: [0, 3], hp: 10, atk: 5, def: 3, role: 'hold', person: [tx('warsaw.units.w5.person.0'), 'wladyslaw-sikorski'], gift: { id: 'wkra', name: tx('warsaw.units.w5.gift.name'), kind: 'twice', turns: [3], who: [tx('warsaw.units.w5.gift.who.0'), 'wladyslaw-sikorski'],
            text: tx('warsaw.units.w5.gift.text'),
            history: tx('warsaw.units.w5.gift.history') } },
            { id: 'wl1', tag: tx('warsaw.units.wl1.tag'), side: 'white', name: tx('warsaw.units.wl1.name'), sub: tx('warsaw.units.wl1.sub'), kind: 'inf', at: [10, 3], hp: 10, atk: 5, def: 3, role: 'push', wake: 2 },
            { id: 'wl3', tag: tx('warsaw.units.wl3.tag'), side: 'white', name: tx('warsaw.units.wl3.name'), sub: tx('warsaw.units.wl3.sub'), kind: 'inf', at: [10, 7], hp: 8, atk: 4, def: 3, role: 'push', wake: 2 },
            { id: 'wcv', tag: tx('warsaw.units.wcv.tag'), side: 'white', name: tx('warsaw.units.wcv.name'), sub: tx('warsaw.units.wcv.sub'), kind: 'cav', at: [10, 4], hp: 8, atk: 5, def: 2, role: 'push', wake: 2 },
        ],
        summary: tx('warsaw.summary'),
        brief: [
            tx('warsaw.brief.0'),
            tx('warsaw.brief.1'),
        ],
        mission: {
            board: [
                [tx('warsaw.mission.board.0.0'), tx('warsaw.mission.board.0.1')],
                [tx('warsaw.mission.board.1.0'), tx('warsaw.mission.board.1.1')],
                [tx('warsaw.mission.board.2.0'), tx('warsaw.mission.board.2.1')],
            ],
        },
        history: tx('warsaw.history'),
    };

    // The main railway lines of 1918 on the map, as [lat, lng] stations
    // and junctions along them (approximate). The war was fought along
    // them: the Czech legion strung out on the Penza–Samara–Chelyabinsk
    // line, Trotsky's train, the Kazan bridge at Sviyazhsk. label: where
    // the line's name is written, for the few that matter most.
    const railways = [
        { id: 'nikolaev', name: tx('railways.nikolaev.name'), pts: [[55.76, 37.62], [56.86, 35.90], [57.88, 34.05], [59.94, 30.31]] },
        { id: 'baltic', name: tx('railways.baltic.name'), pts: [[59.94, 30.31], [59.57, 30.13], [59.37, 28.61], [59.38, 28.19], [59.26, 25.96], [59.44, 24.75]] },
        { id: 'north', name: tx('railways.north.name'), label: [62.6, 40.4], pts: [[55.76, 37.62], [56.30, 38.13], [57.63, 39.87], [58.19, 40.17], [59.22, 39.89], [60.97, 40.25], [61.67, 40.20], [63.45, 40.33], [64.54, 40.54]] },
        { id: 'perm', name: tx('railways.perm.name'), label: [58.75, 52.6], pts: [[58.19, 40.17], [58.47, 41.53], [58.37, 45.51], [58.31, 48.32], [58.60, 49.66], [58.14, 52.66], [58.08, 54.66], [58.01, 56.23], [57.43, 56.94], [56.84, 60.61]] },
        { id: 'nizhny', name: tx('railways.nizhny.name'), pts: [[55.76, 37.62], [56.13, 40.41], [56.33, 44.00]] },
        { id: 'kazan', name: tx('railways.kazan.name'), label: [55.2, 45.2], pts: [[55.76, 37.62], [55.10, 38.77], [54.63, 39.74], [54.35, 41.92], [54.06, 44.95], [54.84, 46.58], [55.51, 47.49], [55.77, 48.66], [55.79, 49.12]] },
        { id: 'simbirsk', name: tx('railways.simbirsk.name'), pts: [[54.06, 44.95], [53.85, 46.35], [54.31, 48.40]] },
        { id: 'transsib', name: tx('railways.transsib.name'), label: [54.85, 63.4], pts: [[54.63, 39.74], [53.71, 40.07], [53.44, 41.81], [53.20, 45.00], [53.12, 46.60], [53.16, 48.47], [53.20, 50.15], [53.22, 50.63], [53.65, 52.43], [53.68, 53.65], [54.74, 55.97], [55.17, 59.65], [55.16, 61.40], [55.44, 65.34]] },
        { id: 'chelyabinsk', name: tx('railways.chelyabinsk.name'), pts: [[55.16, 61.40], [56.84, 60.61]] },
        { id: 'kursk', name: tx('railways.kursk.name'), pts: [[55.76, 37.62], [54.92, 37.41], [54.19, 37.62], [53.28, 36.57], [52.97, 36.07], [51.73, 36.19], [50.60, 36.59], [49.99, 36.23], [48.89, 36.32], [48.85, 37.60], [48.53, 37.71], [47.92, 38.20], [47.21, 38.94], [47.24, 39.71]] },
        { id: 'sevastopol', name: tx('railways.sevastopol.name'), pts: [[48.89, 36.32], [48.32, 35.52], [47.84, 35.14], [46.85, 35.37], [46.24, 34.64], [45.71, 34.39], [44.95, 34.10], [44.62, 33.52]] },
        { id: 'southeast', name: tx('railways.southeast.name'), pts: [[53.71, 40.07], [52.89, 40.49], [52.49, 39.94], [51.66, 39.20], [50.98, 39.50], [48.92, 40.39], [48.13, 40.80], [47.42, 40.09], [47.24, 39.71]] },
        { id: 'tsaritsyn', name: tx('railways.tsaritsyn.name'), pts: [[52.49, 39.94], [51.37, 42.09], [51.19, 42.25], [49.77, 43.66], [48.71, 44.51]] },
        { id: 'saratov', name: tx('railways.saratov.name'), pts: [[52.89, 40.49], [52.72, 41.44], [52.65, 42.73], [52.26, 43.78], [51.87, 45.00], [51.53, 46.03]] },
        { id: 'vladikavkaz', name: tx('railways.vladikavkaz.name'), pts: [[47.24, 39.71], [45.85, 40.12], [45.04, 38.98], [44.72, 37.77]] },
        { id: 'salsk', name: tx('railways.salsk.name'), pts: [[45.85, 40.12], [46.47, 41.54], [47.63, 43.14], [48.71, 44.51]] },
        { id: 'brest', name: tx('railways.brest.name'), pts: [[55.76, 37.62], [55.51, 36.03], [55.21, 34.30], [54.78, 32.05], [54.51, 30.42], [54.23, 28.50], [53.90, 27.57], [53.13, 26.01], [52.10, 23.69], [52.23, 21.01]] },
        { id: 'kiev', name: tx('railways.kiev.name'), pts: [[55.76, 37.62], [55.01, 36.46], [54.51, 36.26], [54.10, 35.34], [53.25, 34.37], [51.24, 33.20], [51.18, 32.82], [51.05, 31.88], [50.45, 30.52]] },
        { id: 'southwest', name: tx('railways.southwest.name'), pts: [[50.45, 30.52], [50.08, 29.92], [49.72, 28.83], [49.89, 28.60], [50.18, 27.06], [50.51, 26.25], [50.08, 25.15], [49.91, 24.62], [49.84, 24.03]] },
    ];


    // The portraits (war/art.js): each person's headgear, hair, face, what
    // they wore and what they are drawn with. side colours the square behind
    // them; no two people are drawn alike (tests/lib/war-scenario-check.js).
    // The pictures of the seasons, battles and forks: public-domain photos,
    // posters and paintings from Wikimedia Commons, kept as webp in
    // public/images/civil-war/ (their sources in CREDITS.md there). `sm`:
    // an 800px copy for phones.
    const C = file => 'https://commons.wikimedia.org/wiki/File:' + file;
    const pictures = {
        czech: { w: 1600, h: 995, sm: true, caption: tx('pictures.czech.caption'), credit: [tx('pictures.czech.credit.0'), C('Chelyabinsk_-_taking_the_railway_station_and_the_city_by_Czechoslovak_Legion,_18_May_1918.png')] },
        kazan: { w: 1600, h: 814, sm: true, caption: tx('pictures.kazan.caption'), credit: [tx('pictures.kazan.credit.0'), C('Trotsky-train-with-double-traction.jpg')] },
        tsaritsyn: { w: 1030, h: 767, sm: true, caption: tx('pictures.tsaritsyn.caption'), credit: [tx('pictures.tsaritsyn.credit.0'), C('Armored_train_during_the_battle_Tsaritsyn_1918-1919.jpg')] },
        kolchak: { w: 777, h: 600, caption: tx('pictures.kolchak.caption'), credit: [tx('pictures.kolchak.credit.0'), C('Oath_to_the_Red_Army.jpg')] },
        directive: { w: 1280, h: 969, sm: true, caption: tx('pictures.directive.caption'), credit: [tx('pictures.directive.credit.0'), C('Деникин_на_Николаевской_площади_Харькова_июнь_1919.jpg')] },
        'directive-poster': { w: 848, h: 1200, sm: true, poster: true, caption: tx('pictures.directive-poster.caption'), credit: [tx('pictures.directive-poster.credit.0'), C('Denikinskaya_banda_by_Deni.jpeg')] },
        orel: { w: 800, h: 594, caption: tx('pictures.orel.caption'), credit: [tx('pictures.orel.credit.0'), C("Checking_passes_in_the_streets_of_Petrograd_on_the_days_of_Yudenich's_advance.jpg")] },
        counter: { w: 750, h: 445, caption: tx('pictures.counter.caption'), credit: [tx('pictures.counter.credit.0'), C('Новороссийская_эвакуация_порт_1.jpg')] },
        poland: { w: 1600, h: 1069, sm: true, caption: tx('pictures.poland.caption'), credit: [tx('pictures.poland.credit.0'), C('Vladimir_Lenin_Speech_in_May_1920.jpg')] },
        'poland-poster': { w: 801, h: 1200, sm: true, poster: true, caption: tx('pictures.poland-poster.caption'), credit: [tx('pictures.poland-poster.credit.0'), C('Ты_записался_добровольцем_(Д._Моор,_1920).jpg')] },
        perekop: { w: 742, h: 519, caption: tx('pictures.perekop.caption'), credit: [tx('pictures.perekop.credit.0'), C('Красная_армия_занимает_Перекоп.jpg')] },
        epilogue: { w: 800, h: 518, caption: tx('pictures.epilogue.caption'), credit: [tx('pictures.epilogue.credit.0'), C('192103-kronstadt-2.jpg')] },
        'battle-kazan': { w: 600, h: 740, caption: tx('pictures.battle-kazan.caption'), credit: [tx('pictures.battle-kazan.credit.0'), C("Leon_Trotsky's_Armored_Train.jpg")] },
        'battle-tsaritsyn': { w: 892, h: 640, sm: true, caption: tx('pictures.battle-tsaritsyn.caption'), credit: [tx('pictures.battle-tsaritsyn.credit.0'), C('Valeriy_Mezhlauk_and_Kliment_Voroshilov_in_Tsaritsyn_(1918).jpg')] },
        'battle-ufa': { w: 1182, h: 626, sm: true, caption: tx('pictures.battle-ufa.caption'), credit: [tx('pictures.battle-ufa.credit.0'), C('После_взятия_Уфы.jpg')] },
        'battle-yegorlyk': { w: 800, h: 579, caption: tx('pictures.battle-yegorlyk.caption'), credit: [tx('pictures.battle-yegorlyk.credit.0'), C('Mitrophan_Grekov_10.jpg')] },
        'battle-warsaw': { w: 1027, h: 780, sm: true, caption: tx('pictures.battle-warsaw.caption'), credit: [tx('pictures.battle-warsaw.credit.0'), C('1st_Cavalry_Army.jpg')] },
        'battle-perekop': { w: 708, h: 471, caption: tx('pictures.battle-perekop.caption'), credit: [tx('pictures.battle-perekop.credit.0'), C('Руины_Перкопа.jpg')] },
        requisition: { w: 1280, h: 923, sm: true, caption: tx('pictures.requisition.caption'), credit: [tx('pictures.requisition.credit.0'), C('Ivan_Vladimirov_requisitioning.jpg!HD.jpg')] },
        'red-wedge': { w: 1466, h: 1200, sm: true, poster: true, caption: tx('pictures.red-wedge.caption'), credit: [tx('pictures.red-wedge.credit.0'), C('Beat_the_Whites_with_the_Red_Wedge.jpg')] },
    };

    const portraits = {
        trotsky: { side: 'red', hair: 'shock', glasses: 'round', beard: 'goatee', moustache: true, dress: 'greatcoat', photo: { file: 'Leon Trotsky (3x4 cropped).jpg', by: tx('portraits.trotsky.photo.by'), licence: 'Public domain', v: 2 } },
        lenin: { side: 'red', hair: 'bald', beard: 'short', moustache: true, cap: 'worker', dress: 'suit', photo: { file: 'Vladímir Lenin (fotografía coloreada).jpg', by: 'Pavel Zhukov', licence: 'Public domain', v: 2 } },
        sverdlov: { side: 'red', hair: 'shock', glasses: 'pince', beard: 'goatee', moustache: true, dress: 'leather', photo: { file: 'Свердлов Яков Михайлович.jpg', by: 'Пётр Адольфович Оцуп', licence: 'Public domain', v: 2 } },
        kalinin: { side: 'red', cap: 'worker', glasses: 'round', beard: 'pointed', moustache: true, dress: 'shirt', photo: { file: 'Михаил Калинин.jpg', by: 'Grigory Vayl', licence: 'Public domain', v: 2 } },
        dzerzhinsky: { side: 'red', hair: 'swept', face: 'long', beard: 'goatee', moustache: true, dress: 'tunic', photo: { file: 'Feliks Dzierżyński.jpg', by: 'M.S. Nappelbaum', licence: 'Public domain', v: 2 } },
        stalin: { side: 'red', hair: 'swept', moustache: 'great', dress: 'tunic', photo: { file: 'Stalin 1920-1 (cropped).jpg', by: tx('portraits.stalin.photo.by'), licence: 'Public domain' } },
        radek: { side: 'red', hair: 'shock', glasses: 'round', beard: 'full', dress: 'suit', photo: { file: 'Радек.JPG', by: tx('portraits.radek.photo.by'), licence: 'Public domain' } },
        'bela-kun': { side: 'red', hair: 'swept', face: 'square', moustache: true, dress: 'suit', photo: { file: 'Bela-kun--outlawsdiary00tormuoft.png', by: 'Gyula Jelfy', licence: 'Public domain', v: 2 } },
        'ioakim-vatsetis': { side: 'red', cap: 'peaked', face: 'square', brows: 'heavy', moustache: true, dress: 'greatcoat', photo: { file: 'II Vatsetis 02.png', by: tx('portraits.ioakim-vatsetis.photo.by'), licence: 'Public domain', v: 2 } },
        sokolnikov: { side: 'red', hair: 'swept', moustache: true, beard: 'short', dress: 'suit', photo: { file: 'Sokolnikov grygory.JPG', by: tx('portraits.sokolnikov.photo.by'), licence: 'Public domain', v: 2 } },
        frunze: { side: 'red', cap: 'budenovka', beard: 'short', moustache: true, dress: 'tunic', photo: { file: 'Michaił Frunze.jpg', by: tx('portraits.frunze.photo.by'), licence: 'Public domain', v: 2 } },
        'semyon-budyonny': { side: 'red', cap: 'budenovka', moustache: 'great', dress: 'tunic', photo: { file: 'SM-Budyonny-01.jpg', by: tx('portraits.semyon-budyonny.photo.by'), licence: 'Public domain', v: 2 } },
        'filipp-mironov': { side: 'red', cap: 'papakha', moustache: true, beard: 'short', grey: true, dress: 'tunic', photo: { file: 'Mironov-Filipp-Kuzmich.jpg', by: tx('portraits.filipp-mironov.photo.by'), licence: 'Public domain', v: 2 } },
        'sergey-kamenev': { side: 'red', cap: 'peaked', moustache: 'great', dress: 'greatcoat', photo: { file: 'Sergey Sergeyevich Kamenev.jpg', by: tx('portraits.sergey-kamenev.photo.by'), licence: 'CC BY 4.0', v: 2 } },
        tukhachevsky: { side: 'red', cap: 'budenovka', dress: 'tunic', photo: { file: 'Mikhail Nikolayevich Tukhachevsky.jpg', by: tx('portraits.tukhachevsky.photo.by'), licence: 'Public domain', v: 2 } },
        'hayk-bzhishkyan': { side: 'red', cap: 'peaked', face: 'square', moustache: true, dress: 'leather', photo: { file: 'Gayk Bzhishkyan.jpg', by: tx('portraits.hayk-bzhishkyan.photo.by'), licence: 'Public domain', v: 2 } },
        'vitaly-primakov': { side: 'red', cap: 'papakha', dress: 'cherkeska', photo: { file: 'Primakov Vitaly Markovich (1925).jpg', by: tx('portraits.vitaly-primakov.photo.by'), licence: 'Public domain', v: 2 } },
        'fyodor-raskolnikov': { side: 'red', cap: 'naval', dress: 'naval', photo: { file: 'Raskolnikov FF.jpg', by: tx('portraits.fyodor-raskolnikov.photo.by'), licence: 'Public domain', v: 2 } },
        'vladimir-azin': { side: 'red', cap: 'budenovka', face: 'long', brows: 'heavy', moustache: true, dress: 'tunic', photo: { file: 'Azin, Vladimir Martinovich.jpg', by: tx('portraits.vladimir-azin.photo.by'), licence: 'Public domain', v: 2 } },
        ordzhonikidze: { side: 'red', cap: 'peaked', moustache: true, face: 'square', dress: 'greatcoat', photo: { file: 'Sergo Ordzhonikidze in Uniform.jpg', by: tx('portraits.ordzhonikidze.photo.by'), licence: 'Public domain' } },
        kirov: { side: 'red', hair: 'swept', face: 'square', dress: 'tunic', photo: { file: 'Sergei Kirov 1934.jpg', by: 'Mikhail Kalashnikov', licence: 'Public domain' } },
        smilga: { side: 'red', hair: 'bald', glasses: 'round', beard: 'goatee', moustache: true, dress: 'greatcoat', photo: { file: 'Smilga IT.jpg', by: tx('portraits.smilga.photo.by'), licence: 'Public domain' } },
        'sergei-gusev': { side: 'red', hair: 'swept', glasses: 'round', face: 'square', dress: 'tunic', photo: { file: 'Gusev SI.jpg', by: tx('portraits.sergei-gusev.photo.by'), licence: 'Public domain' } },
        kuibyshev: { side: 'red', hair: 'shock', face: 'long', dress: 'tunic', photo: { file: 'Валериан Владимирович Куйбышев.jpg', by: tx('portraits.kuibyshev.photo.by'), licence: 'Public domain' } },
        'mikhail-lashevich': { side: 'red', hair: 'bald', moustache: true, face: 'square', dress: 'tunic', photo: { file: 'Mikhail Lashevich attending the 8th Party Congress in 1919.jpg', by: tx('portraits.mikhail-lashevich.photo.by'), licence: 'Public domain' } },
        voroshilov: { side: 'red', cap: 'peaked', moustache: true, dress: 'tunic', photo: { file: 'Kliment Voroshilov after second Order of the Red Banner.png', by: tx('portraits.voroshilov.photo.by'), licence: 'Public domain' } },
        'grigory-kulik': { side: 'red', cap: 'peaked', face: 'long', dress: 'tunic', photo: { file: 'Григорий Иванович Кулик.jpg', by: tx('portraits.grigory-kulik.photo.by'), licence: 'Public domain', v: 2 } },
        'boris-dumenko': { side: 'red', cap: 'papakha', face: 'square', moustache: 'great', dress: 'tunic', photo: { file: 'Dumenko-Borys-Mokiyovych.jpg', by: tx('portraits.boris-dumenko.photo.by'), licence: 'Public domain' } },
        'dmitry-zhloba': { side: 'red', cap: 'peaked', moustache: true, beard: 'short', dress: 'leather', photo: { file: 'Zhloba2.jpg', by: tx('portraits.dmitry-zhloba.photo.by'), licence: 'Public domain' } },
        'vladimir-smirnov': { side: 'red', hair: 'swept', glasses: 'pince', beard: 'short', moustache: true, dress: 'leather', photo: { file: 'Smirnov VM 1917.jpg', by: tx('portraits.vladimir-smirnov.photo.by'), licence: 'Public domain', v: 2 } },
        // A soldier who speaks for his unit.
        'red-soldier': { side: 'red', cap: 'budenovka', moustache: true, dress: 'greatcoat' },
        'vasily-chapayev': { side: 'red', cap: 'papakha', moustache: 'curled', dress: 'tunic', photo: { file: 'Vasily Chapayev 001.jpg', by: tx('portraits.vasily-chapayev.photo.by'), licence: 'Public domain' } },
        'vasily-blyukher': { side: 'red', cap: 'budenovka', face: 'square', brows: 'heavy', dress: 'tunic', photo: { file: 'Vasily Konstantinovich Blyukher.jpg', by: tx('portraits.vasily-blyukher.photo.by'), licence: 'CC BY 4.0', v: 2 } },
        'ivan-kutyakov': { side: 'red', cap: 'peaked', dress: 'tunic', photo: { file: '1920th-Kutyakov.jpg', by: 'РККА, 1920-е года', licence: 'Public domain' } },
        'maria-spiridonova': { side: 'black', hair: 'bun', glasses: 'pince', dress: 'blouse', photo: { file: 'MarijaSpiridonova.jpg', by: tx('portraits.maria-spiridonova.photo.by'), licence: 'Public domain' } },
        'nestor-makhno': { side: 'black', hair: 'long', cap: 'papakha', dress: 'shirt', photo: { file: '1921. Нестор Махно в лагере для перемещенных лиц в Румынии.jpg', by: tx('portraits.nestor-makhno.photo.by'), licence: 'Public domain', v: 2 } },
        'semyon-karetnik': { side: 'black', hair: 'swept', moustache: true, dress: 'shirt', photo: { file: 'Simon Karetnik.jpg', by: tx('portraits.semyon-karetnik.photo.by'), licence: 'Public domain' } },
        'nykyfor-hryhoriv': { side: 'national', cap: 'papakha', moustache: 'great', dress: 'greatcoat', photo: { file: 'Caricature of ataman Grigoryev.jpg', by: tx('portraits.nykyfor-hryhoriv.photo.by'), licence: 'Public domain' } },
        'symon-petliura': { side: 'national', cap: 'peaked', face: 'long', dress: 'greatcoat', photo: { file: 'Symon Petlura – 1919.jpg', by: tx('portraits.symon-petliura.photo.by'), licence: 'Public domain' } },
        'jozef-pilsudski': { side: 'national', cap: 'maciejowka', brows: 'heavy', moustache: 'great', dress: 'field', photo: { file: 'Józefpiłsudski.jpg', by: 'Witold Pikiel', licence: 'Public domain' } },
        'alexander-kolchak': { side: 'white', cap: 'naval', face: 'long', brows: 'heavy', dress: 'naval', photo: { file: 'Kolchak07.jpg', by: tx('portraits.alexander-kolchak.photo.by'), licence: 'Public domain' } },
        'anton-denikin': { side: 'white', cap: 'peaked', beard: 'pointed', moustache: true, grey: true, dress: 'epaulets', photo: { file: 'Denikin1.PNG', by: tx('portraits.anton-denikin.photo.by'), licence: 'Public domain', v: 2 } },
        'pyotr-wrangel': { side: 'white', cap: 'papakha', face: 'long', dress: 'cherkeska', photo: { file: 'Pyotr Wrangel 1920, painting.jpg', by: tx('portraits.pyotr-wrangel.photo.by'), licence: 'Public domain' } },
        'nikolai-yudenich': { side: 'white', cap: 'peaked', face: 'square', moustache: 'great', dress: 'epaulets', photo: { file: 'Nikolai N. Yudenich.jpg', by: tx('portraits.nikolai-yudenich.photo.by'), licence: 'Public domain' } },
        'vladimir-may-mayevsky': { side: 'white', cap: 'peaked', glasses: 'pince', moustache: true, dress: 'epaulets', photo: { file: 'May-Maevski.jpg', by: tx('portraits.vladimir-may-mayevsky.photo.by'), licence: 'Public domain' } },
        'radola-gajda': { side: 'white', cap: 'peaked', face: 'long', dress: 'epaulets', photo: { file: 'Gajda-portret.JPG', by: tx('portraits.radola-gajda.photo.by'), licence: 'CC BY-SA 3.0' } },
        'frederick-poole': { side: 'white', cap: 'peaked', face: 'square', moustache: true, dress: 'field', photo: { file: 'Frederick Cuthbert Poole (c.1918).jpg', by: tx('portraits.frederick-poole.photo.by'), licence: 'Public domain' } },
        'yevgeny-miller': { side: 'white', face: 'long', beard: 'pointed', moustache: 'great', grey: true, dress: 'epaulets', photo: { file: 'Evgenij Miller.jpg', by: tx('portraits.yevgeny-miller.photo.by'), licence: 'Public domain' } },
        'alexander-kutepov': { side: 'white', cap: 'peaked', beard: 'full', moustache: true, dress: 'epaulets', photo: { file: 'Alexander Kutepov.jpg', by: tx('portraits.alexander-kutepov.photo.by'), licence: 'Public domain', v: 2 } },
        'pyotr-krasnov': { side: 'white', cap: 'papakha', face: 'long', moustache: true, grey: true, dress: 'epaulets', photo: { file: 'KomandovanieDobrarmii-2.jpg', by: tx('portraits.pyotr-krasnov.photo.by'), licence: 'Public domain' } },
        'konstantin-mamontov': { side: 'white', cap: 'papakha', moustache: 'great', grey: true, dress: 'epaulets', photo: { file: 'Mamontov K.K. 1869-1920.jpg', by: tx('portraits.konstantin-mamontov.photo.by'), licence: 'Public domain', v: 2 } },
        'vladimir-kappel': { side: 'white', cap: 'peaked', moustache: true, beard: 'short', dress: 'epaulets', photo: { file: 'Каппель, Владимир Оскарович.jpg', by: tx('portraits.vladimir-kappel.photo.by'), licence: 'Public domain', v: 2 } },
        'mikhail-hanzhin': { side: 'white', cap: 'peaked', moustache: true, dress: 'epaulets', photo: { file: 'MV Khanzhin.jpg', by: tx('portraits.mikhail-hanzhin.photo.by'), licence: 'Public domain' } },
        'ivan-barbovich': { side: 'white', cap: 'papakha', face: 'square', moustache: true, dress: 'epaulets', photo: { file: 'Ivan Barbovich.jpg', by: tx('portraits.ivan-barbovich.photo.by'), licence: 'Public domain' } },
        'sergei-voitsekhovsky': { side: 'white', cap: 'peaked', moustache: true, face: 'long', dress: 'epaulets', photo: { file: 'Sergei Wojciechowski.jpg', by: tx('portraits.sergei-voitsekhovsky.photo.by'), licence: 'Public domain' } },
        'wladyslaw-sikorski': { side: 'national', cap: 'maciejowka', moustache: true, face: 'square', dress: 'epaulets', photo: { file: 'Sikorski prime minister.jpg', by: tx('portraits.wladyslaw-sikorski.photo.by'), licence: 'Public domain' } },
        'oka-gorodovikov': { side: 'red', cap: 'papakha', face: 'square', brows: 'heavy', moustache: 'great', dress: 'tunic', photo: { file: 'Oka Gorodovikov.jpg', by: tx('portraits.oka-gorodovikov.photo.by'), licence: 'Public domain' } },
        timoshenko: { side: 'red', cap: 'budenovka', face: 'long', dress: 'tunic', photo: { file: 'Semyon Timoshenko.jpg', by: tx('portraits.timoshenko.photo.by'), licence: 'CC BY 4.0' } },
        'alexander-pavlov': { side: 'white', cap: 'peaked', face: 'long', moustache: true, beard: 'short', dress: 'epaulets', photo: { file: 'Polkovnik Pavlov A A.jpg', wiki: 'ru', by: tx('portraits.alexander-pavlov.photo.by'), licence: 'Public domain', v: 2 } },
    };

    // What each speaker was at the time, shown beside the name: a title, or
    // [season id, title] pairs in calendar order when the post changed (the
    // last pair whose season has come applies).
    const roles = {
        trotsky: tx('roles.trotsky'),
        lenin: tx('roles.lenin'),
        stalin: [['czech', tx('roles.stalin.0.1')], ['kazan', tx('roles.stalin.1.1')], ['tsaritsyn', tx('roles.stalin.2.1')], ['kolchak', tx('roles.stalin.3.1')], ['orel', tx('roles.stalin.4.1')], ['poland', tx('roles.stalin.5.1')]],
        sverdlov: tx('roles.sverdlov'),
        kalinin: tx('roles.kalinin'),
        dzerzhinsky: tx('roles.dzerzhinsky'),
        sokolnikov: tx('roles.sokolnikov'),
        radek: tx('roles.radek'),
        'vladimir-smirnov': tx('roles.vladimir-smirnov'),
        'ioakim-vatsetis': tx('roles.ioakim-vatsetis'),
        'sergey-kamenev': [['kolchak', tx('roles.sergey-kamenev.0.1')], ['orel', tx('roles.sergey-kamenev.1.1')]],
        frunze: [['kolchak', tx('roles.frunze.0.1')], ['perekop', tx('roles.frunze.1.1')]],
        tukhachevsky: [['czech', tx('roles.tukhachevsky.0.1')], ['poland', tx('roles.tukhachevsky.1.1')]],
        voroshilov: [['czech', tx('roles.voroshilov.0.1')], ['tsaritsyn', tx('roles.voroshilov.1.1')], ['kolchak', tx('roles.voroshilov.2.1')]],
        'semyon-budyonny': tx('roles.semyon-budyonny'),
        'filipp-mironov': [['kolchak', tx('roles.filipp-mironov.0.1')], ['orel', tx('roles.filipp-mironov.1.1')], ['perekop', tx('roles.filipp-mironov.2.1')]],
        'hayk-bzhishkyan': tx('roles.hayk-bzhishkyan'),
        'fyodor-raskolnikov': tx('roles.fyodor-raskolnikov'),
        'vladimir-azin': tx('roles.vladimir-azin'),
        'grigory-kulik': tx('roles.grigory-kulik'),
        'boris-dumenko': tx('roles.boris-dumenko'),
        'dmitry-zhloba': tx('roles.dmitry-zhloba'),
        'vasily-chapayev': tx('roles.vasily-chapayev'),
        'ivan-kutyakov': tx('roles.ivan-kutyakov'),
        'vitaly-primakov': tx('roles.vitaly-primakov'),
        'vasily-blyukher': tx('roles.vasily-blyukher'),
        'maria-spiridonova': tx('roles.maria-spiridonova'),
        'nestor-makhno': tx('roles.nestor-makhno'),
        'semyon-karetnik': tx('roles.semyon-karetnik'),
        'nykyfor-hryhoriv': tx('roles.nykyfor-hryhoriv'),
        'bela-kun': tx('roles.bela-kun'),
        'jozef-pilsudski': tx('roles.jozef-pilsudski'),
        'symon-petliura': tx('roles.symon-petliura'),
        'alexander-kolchak': tx('roles.alexander-kolchak'),
        'anton-denikin': tx('roles.anton-denikin'),
        'pyotr-wrangel': [['directive', tx('roles.pyotr-wrangel.0.1')], ['poland', tx('roles.pyotr-wrangel.1.1')]],
        'nikolai-yudenich': tx('roles.nikolai-yudenich'),
        'vladimir-may-mayevsky': tx('roles.vladimir-may-mayevsky'),
        'radola-gajda': tx('roles.radola-gajda'),
        'frederick-poole': tx('roles.frederick-poole'),
        'yevgeny-miller': tx('roles.yevgeny-miller'),
        'alexander-kutepov': tx('roles.alexander-kutepov'),
        'pyotr-krasnov': tx('roles.pyotr-krasnov'),
        'konstantin-mamontov': tx('roles.konstantin-mamontov'),
        'vladimir-kappel': tx('roles.vladimir-kappel'),
        'mikhail-hanzhin': tx('roles.mikhail-hanzhin'),
        'ivan-barbovich': tx('roles.ivan-barbovich'),
    };

    // Words a newcomer may not know, as they appear in the briefings and
    // the events: a plain sentence, and the CommuLingo entry if there is one.
    const glossary = [
        { term: tx('glossary.0.term'), gloss: tx('glossary.0.gloss'), href: null },
        { term: tx('glossary.1.term'), gloss: tx('glossary.1.gloss'), href: null },
        { term: tx('glossary.2.term'), gloss: tx('glossary.2.gloss'), href: null },
        { term: tx('glossary.3.term'), gloss: tx('glossary.3.gloss'), href: null },
        { term: tx('glossary.4.term'), gloss: tx('glossary.4.gloss'), href: T('political-commissar') },
        { term: tx('glossary.5.term'), gloss: tx('glossary.5.gloss'), href: null },
        { term: tx('glossary.6.term'), gloss: tx('glossary.6.gloss'), href: T('white-movement') },
        { term: tx('glossary.7.term'), gloss: tx('glossary.7.gloss'), href: T('czechoslovak-legion') },
        { term: tx('glossary.8.term'), gloss: tx('glossary.8.gloss'), href: T('komuch') },
        { term: tx('glossary.9.term'), gloss: tx('glossary.9.gloss'), href: T('left-socialist-revolutionaries') },
        { term: tx('glossary.10.term'), gloss: tx('glossary.10.gloss'), href: T('socialist-revolutionary-party-srs') },
        { term: tx('glossary.11.term'), gloss: tx('glossary.11.gloss'), href: T('cossacks') },
        { term: tx('glossary.12.term'), gloss: tx('glossary.12.gloss'), href: T('cheka') },
        { term: tx('glossary.13.term'), gloss: tx('glossary.13.gloss'), href: T('voenspets') },
        { term: tx('glossary.14.term'), gloss: tx('glossary.14.gloss'), href: T('revvoensovet') },
        { term: tx('glossary.15.term'), gloss: tx('glossary.15.gloss'), href: T('armoured-train') },
        { term: tx('glossary.16.term'), gloss: tx('glossary.16.gloss'), href: T('prodrazvyorstka') },
        { term: tx('glossary.17.term'), gloss: tx('glossary.17.gloss'), href: T('kombedy-committees-of-the-poor') },
        { term: tx('glossary.18.term'), gloss: tx('glossary.18.gloss'), href: T('green-armies') },
        { term: tx('glossary.19.term'), gloss: tx('glossary.19.gloss'), href: T('prodnalog') },
        { term: tx('glossary.20.term'), gloss: tx('glossary.20.gloss'), href: E('brest-litovsk') },
        { term: tx('glossary.21.term'), gloss: tx('glossary.21.gloss'), href: T('curzon-line') },
    ];


    // The strategic map (services/war-map.js): its frame, the event-control
    // document whose phases colour history's control, the hub every front
    // runs out from (voices may speak at it: at 'moscow'), the railways,
    // and nudges for city names that would collide (dx, dy, anchor).
    const map = {
        box: { west: 19, east: 66, south: 42, north: 66 }, control: 'civil-war', title: tx('map.title'),
        hub: moscow, hubId: 'moscow', railways,
        labelAt: { 가치나: [8, 14, 'start'], 얌부르크: [-8, 4, 'end'], 페트로그라드: [8, -2, 'start'] },
        // Places the briefs and voices name that are not front cities:
        // regions, rivers and towns ([이름, 위도, 경도, kind, 'below' or 'above'
        // for a town named under or over its dot]); and
        // places beyond the frame, named at its edge in their direction.
        places: [
            [tx('map.places.0.0'), 53.6, 47.2, 'river'], [tx('map.places.1.0'), 49.2, 41.6, 'river'], [tx('map.places.2.0'), 52.6, 21.6, 'river'],
            [tx('map.places.3.0'), 60.6, 58.6, 'region'], [tx('map.places.4.0'), 60.2, 64.0, 'region'], [tx('map.places.5.0'), 45.3, 34.2, 'region'],
            [tx('map.places.6.0'), 45.5, 37.6, 'region'], [tx('map.places.7.0'), 48.3, 38.3, 'region'], [tx('map.places.8.0'), 44.5, 45.3, 'region'], [tx('map.places.9.0'), 48.9, 32.6, 'region'],
            [tx('map.places.10.0'), 47.2, 28.6, 'region'], [tx('map.places.11.0'), 58.6, 24.2, 'region'], [tx('map.places.12.0'), 56.9, 24.9, 'region'],
            [tx('map.places.13.0'), 55.16, 61.4, 'town', 'above'], [tx('map.places.14.0'), 56.85, 53.2, 'town'], [tx('map.places.15.0'), 53.2, 45.0, 'town'],
            [tx('map.places.16.0'), 52.73, 41.45, 'town', 'below'], [tx('map.places.17.0'), 51.67, 39.2, 'town', 'below'], [tx('map.places.18.0'), 46.48, 30.73, 'town'],
            [tx('map.places.19.0'), 44.72, 37.77, 'town', 'below'], [tx('map.places.20.0'), 58.01, 56.25, 'town'],
        ],
        // Operations told on the map (war/ui/game.js): when one plays (a
        // season's turn and phase, the flag a choice set or the card sent),
        // its steps go first among the season's voices, each drawing its
        // arrows ([위도, 경도] paths) as its words show. side: 'red' or a
        // faction kind; style: 'strike' (the move told), 'beaten' (a move
        // broken), 'next' (what is left to do, dashed); gather: a ring where
        // forces stand ready; clash: where they met. The bubble points at
        // the step's last arrowhead.
        operations: {
            frunze: {
                title: tx('map.operations.frunze.title'), who: [tx('map.operations.frunze.who.0'), 'frunze'], turn: 'directive', phase: 'plan', flag: 'flank',
                steps: [
                    {
                        date: tx('map.operations.frunze.steps.0.date'), text: tx('map.operations.frunze.steps.0.text'),
                        draw: [{ side: 'white', style: 'strike', path: [[54.74, 55.97], [54.10, 54.12], [53.65, 52.43], [53.40, 51.30]], name: tx('map.operations.frunze.steps.0.draw.0.name') }],
                    },
                    {
                        date: tx('map.operations.frunze.steps.1.date'), text: tx('map.operations.frunze.steps.1.text'),
                        draw: [{ gather: [52.79, 52.26], name: tx('map.operations.frunze.steps.1.draw.0.name') }],
                    },
                    {
                        date: tx('map.operations.frunze.steps.2.date'), text: tx('map.operations.frunze.steps.2.text'),
                        draw: [
                            { side: 'white', style: 'beaten', path: [[54.74, 55.97], [54.10, 54.12], [53.65, 52.43], [53.40, 51.30]] },
                            { side: 'red', style: 'strike', path: [[52.79, 52.26], [53.65, 52.43], [54.54, 52.79]], name: tx('map.operations.frunze.steps.2.draw.1.name') },
                            { side: 'red', style: 'strike', path: [[53.40, 52.55], [53.85, 53.40], [54.10, 54.12]], name: tx('map.operations.frunze.steps.2.draw.2.name') },
                            { clash: [53.65, 52.43], name: tx('map.operations.frunze.steps.2.draw.3.name') },
                        ],
                    },
                    {
                        date: tx('map.operations.frunze.steps.3.date'), text: tx('map.operations.frunze.steps.3.text'),
                        draw: [{ side: 'red', style: 'next', path: [[54.10, 54.12], [54.45, 55.20], [54.74, 55.97]], name: tx('map.operations.frunze.steps.3.draw.0.name') }],
                    },
                ],
            },
            mironov: {
                title: tx('map.operations.mironov.title'), who: [tx('map.operations.mironov.who.0'), 'filipp-mironov'], turn: 'perekop', phase: 'review', card: 'mironov',
                steps: [
                    {
                        date: tx('map.operations.mironov.steps.0.date'), text: tx('map.operations.mironov.steps.0.text'),
                        draw: [
                            { side: 'white', style: 'strike', path: [[47.80, 35.05], [47.62, 34.55], [47.66, 33.95]], name: tx('map.operations.mironov.steps.0.draw.0.name') },
                            { gather: [46.82, 33.48], name: tx('map.operations.mironov.steps.0.draw.1.name') },
                        ],
                    },
                    {
                        date: tx('map.operations.mironov.steps.1.date'), text: tx('map.operations.mironov.steps.1.text'),
                        draw: [
                            { side: 'red', style: 'strike', path: [[48.15, 33.75], [47.85, 33.90], [47.68, 34.02]], name: tx('map.operations.mironov.steps.1.draw.0.name') },
                            { clash: [47.66, 33.98], name: tx('map.operations.mironov.steps.1.draw.1.name') },
                            { side: 'white', style: 'beaten', path: [[47.66, 33.95], [47.62, 34.55], [47.80, 35.05]] },
                        ],
                    },
                    {
                        date: tx('map.operations.mironov.steps.2.date'), text: tx('map.operations.mironov.steps.2.text'),
                        draw: [{ side: 'red', style: 'strike', path: [[47.57, 34.39], [47.05, 34.45], [46.55, 34.10]], name: tx('map.operations.mironov.steps.2.draw.0.name') }],
                    },
                ],
            },
        },
        beyond: [[tx('map.beyond.0.0'), 54.98, 73.37], [tx('map.beyond.1.0'), 43.12, 131.9], [tx('map.beyond.2.0'), 52.29, 104.3], [tx('map.beyond.3.0'), 68.97, 33.08]],
        // The map key: the game layer's colours (holders by faction kind),
        // and history's control layer.
        legend: [['cw-key-held', tx('map.legend.0.1')], ['cw-key-lost k-white', tx('map.legend.1.1')], ['cw-key-lost k-interv', tx('map.legend.2.1')], ['cw-key-lost k-central', tx('map.legend.3.1')], ['cw-key-lost k-national', tx('map.legend.4.1')]],
        historyLegend: [['is-red', tx('map.historyLegend.0.1')], ['is-blue', tx('map.historyLegend.1.1')], ['is-amber', tx('map.historyLegend.2.1')], ['is-gray', tx('map.historyLegend.3.1')], ['is-black', tx('map.historyLegend.4.1')]],
    };

    // The screen's words for this war's things (war/ui/game.js), and the
    // stats the HUD shows: warn below a value, a chart line in the
    // retrospect, command when the stat sets the command points.
    const ui = {
        aria: { calendar: tx('ui.aria.calendar'), stats: tx('ui.aria.stats'), army: tx('ui.aria.army') },
        player: tx('ui.player'), playerUnits: tx('ui.playerUnits'), enemy: tx('ui.enemy'), enemyAll: tx('ui.enemyAll'),
        unit: tx('ui.unit'), leader: tx('ui.leader'), food: tx('ui.food'), unrest: tx('ui.unrest'),
        hud: [
            { stat: 'peasants', label: tx('ui.hud.0.label'), warnBelow: 35, warnNote: tx('ui.hud.0.warnNote'), chart: 40, chartNote: tx('ui.hud.0.chartNote') },
            { stat: 'workers', label: tx('ui.hud.1.label'), note: tx('ui.hud.1.note'), warnBelow: 40, chart: null },
            { stat: 'cohesion', label: tx('ui.hud.2.label'), warnBelow: 40, command: true, chart: 30, chartNote: tx('ui.hud.2.chartNote'), split: tx('ui.hud.2.split') },
        ],
        cardStats: { peasants: tx('ui.cardStats.peasants'), workers: tx('ui.cardStats.workers'), cohesion: tx('ui.cardStats.cohesion') },
        // The game's two numbers in plain words (war/ui/game.js).
        words: { strength: tx('ui.words.strength'), pressure: tx('ui.words.pressure'), perDivision: tx('ui.words.perDivision') },
        save: 'civil-war-v1-save',
        // Sound effects (war/ui/sound.js): most shared with 「조국 전선」, the
        // armoured train and the sabre charge its own (public/sounds/civil-war/
        // CREDITS.md). The train sounds on the rails in battle and when
        // Trotsky's train is sent to a front or moved to another (play.train).
        // No tanks, anti-tank guns or rocket launchers here; one air raid (a
        // biplane's pass); a feat sounds its kind's signal (a whistle, bolts, a
        // volley, a cry, a charge call, men's cheers for a muster, a steamer's), else a bugle.
        sounds: {
            base: '/sounds/',
            cues: {
                'attack.inf': 'great-patriotic-war/attack.inf-v1.mp3',
                attack: 'great-patriotic-war/attack-v1.mp3',
                'attack.art': 'great-patriotic-war/attack.art-v1.mp3',
                'attack.cav': 'civil-war/attack.cav-v1.mp3',
                fall: 'great-patriotic-war/fall-v1.mp3',
                move: 'great-patriotic-war/move-v1.mp3',
                // Infantry marches or runs, in turn (the most heard cue of all).
                'move.inf': ['great-patriotic-war/move-v1.mp3', 'great-patriotic-war/move.inf-v1.mp3'],
                'move.cav': 'great-patriotic-war/move.cav-v1.mp3',
                'move.rail': 'civil-war/move.rail-v1.mp3',
                'play.train': 'civil-war/move.rail-v1.mp3',
                // The cavalry armies sent to a front gallop (2026-12-06); 「제1기병군 창설」 keeps the paper.
                'play.konarmia': 'great-patriotic-war/move.cav-v1.mp3',
                'play.mironov': 'great-patriotic-war/move.cav-v1.mp3',
                feat: 'great-patriotic-war/arrive-v1.mp3',
                'feat.strike': 'great-patriotic-war/feat.strike-v1.mp3',
                'feat.assault': 'great-patriotic-war/feat.assault-v1.mp3',
                'feat.order': 'great-patriotic-war/feat.order-v1.mp3',
                'feat.brace': 'great-patriotic-war/feat.brace-v1.mp3',
                'feat.ride': 'great-patriotic-war/feat.ride-v1.mp3',
                'feat.muster': 'civil-war/feat.muster-v1.mp3',
                'feat.ferry': 'civil-war/feat.ferry-v1.mp3',
                // The named commanders' kinds share the signals nearest them: a cry for a
                // unit sent in again and a rally, a volley for the barrage, a charge call.
                'feat.again': 'great-patriotic-war/feat.assault-v1.mp3',
                'feat.rally': 'civil-war/feat.muster-v1.mp3',
                // (guns in a volley: it had 「조국 전선」's rocket salvo until 2026-12-05)
                'feat.barrage': 'great-patriotic-war/feat.prep-v1.mp3',
                'feat.raid': 'great-patriotic-war/feat.ride-v1.mp3',
                'feat.charge': 'great-patriotic-war/feat.ride-v1.mp3',
                'feat.close': 'great-patriotic-war/feat.assault-v1.mp3',
                'feat.rout': 'great-patriotic-war/feat.ride-v1.mp3',
                'feat.drive': 'great-patriotic-war/feat.order-v1.mp3',
                'feat.twin': 'great-patriotic-war/feat.order-v1.mp3',
                'feat.regroup': 'great-patriotic-war/feat.ride-v1.mp3',
                // The machine-gun carts' trap waits with bolts drawn (it fell back to the bugle).
                'feat.ambush': 'great-patriotic-war/feat.brace-v1.mp3',
                aim: 'great-patriotic-war/aim-v1.mp3',
                arrive: 'great-patriotic-war/arrive-v1.mp3',
                air: 'great-patriotic-war/cover-v1.mp3',
                won: 'great-patriotic-war/won-v1.mp3',
                lost: 'great-patriotic-war/lost-v1.mp3',
                surrender: 'great-patriotic-war/surrender-v1.mp3',
                // The ring shut on the enemy, the alarm for our own cut off, an empty tin for hunger, a shout behind the enemy's line (2026-12-05).
                cut: 'great-patriotic-war/cut-v1.mp3',
                'cut.mine': 'great-patriotic-war/cut.mine-v1.mp3',
                starve: 'great-patriotic-war/starve-v1.mp3',
                turned: 'great-patriotic-war/turned-v1.mp3',
                settle: 'great-patriotic-war/settle-v1.mp3',
                // The planning table and the season's close (2026-12-05): a counter set down, a seal, an order slip slid over or picked up,
                // a signature, a telegraph's answer, guns far off as the fronts move, a flourish for the medal, a page, a drum roll, the war's end.
                alloc: 'great-patriotic-war/alloc-v1.mp3',
                commissar: 'great-patriotic-war/commissar-v1.mp3',
                play: 'great-patriotic-war/play-v1.mp3',
                unplay: 'great-patriotic-war/unplay-v1.mp3',
                choose: 'great-patriotic-war/choose-v1.mp3',
                respond: 'great-patriotic-war/respond-v1.mp3',
                fronts: 'great-patriotic-war/fronts-v1.mp3',
                medal: 'great-patriotic-war/medal-v1.mp3',
                next: 'great-patriotic-war/next-v1.mp3',
                battle: 'great-patriotic-war/battle-v1.mp3',
                'end.won': 'great-patriotic-war/end.won-v1.mp3',
                'end.lost': 'great-patriotic-war/end.lost-v1.mp3',
            },
        },
        // The season's medal (war/ui/game.js outlook): no front behind
        // history's line, one ahead of it. Shown, never counted by the rules.
        medal: {
            name: tx('ui.medal.name'), short: tx('ui.medal.short'),
            rule: tx('ui.medal.rule'),
            note: tx('ui.medal.note'),
        },
        // A battle's merits (war/ui/game.js battleMerits): the win, a quick
        // one (the reward's quick, else par), every Red unit brought back.
        merits: { quick: tx('ui.merits.quick'), whole: tx('ui.merits.whole') },
        // The first-game guide's word on the stat bars (war/ui/game.js coachSteps).
        coach: { stats: tx('ui.coach.stats') },
        // Battle units' kinds as the unit card names them (war/ui/game.js unitInfo).
        kinds: {
            rail: tx('ui.kinds.rail'), garrison: tx('ui.kinds.garrison'), shock: tx('ui.kinds.shock'), cossack: tx('ui.kinds.cossack'),
            heavyart: tx('ui.kinds.heavyart'), horseart: tx('ui.kinds.horseart'), flotilla: tx('ui.kinds.flotilla'),
        },
        kindLinks: { rail: T('armoured-train'), cav: T('red-army-cavalry') },
        // What a commander is like, in a line under his name on his unit's card:
        // the trait his feat is drawn from (a named commander's feat is his own:
        // dev_docs/civil-war-game.md 4.7).
        characters: {
            tukhachevsky: tx('ui.characters.tukhachevsky'),
            'hayk-bzhishkyan': tx('ui.characters.hayk-bzhishkyan'),
            'fyodor-raskolnikov': tx('ui.characters.fyodor-raskolnikov'),
            trotsky: tx('ui.characters.trotsky'),
            voroshilov: tx('ui.characters.voroshilov'),
            'grigory-kulik': tx('ui.characters.grigory-kulik'),
            'dmitry-zhloba': tx('ui.characters.dmitry-zhloba'),
            'ivan-kutyakov': tx('ui.characters.ivan-kutyakov'),
            'vitaly-primakov': tx('ui.characters.vitaly-primakov'),
            'semyon-budyonny': tx('ui.characters.semyon-budyonny'),
            'vasily-blyukher': tx('ui.characters.vasily-blyukher'),
            'vladimir-azin': tx('ui.characters.vladimir-azin'),
            'boris-dumenko': tx('ui.characters.boris-dumenko'),
            'vasily-chapayev': tx('ui.characters.vasily-chapayev'),
            'semyon-karetnik': tx('ui.characters.semyon-karetnik'),
            'filipp-mironov': tx('ui.characters.filipp-mironov'),
            'wladyslaw-sikorski': tx('ui.characters.wladyslaw-sikorski'),
            'oka-gorodovikov': tx('ui.characters.oka-gorodovikov'),
            timoshenko: tx('ui.characters.timoshenko'),
        },
    };

    // ── The campaign's rules (war/engine.js; schema in dev_docs/war-engine.md) ──

    // The engine's words that name this war's things.
    const texts = {
        leader: tx('texts.leader'),
        moved: tx('texts.moved'),
        momentumPart: tx('texts.momentumPart'),
        pursuitPart: tx('texts.pursuitPart'),
        behindPart: tx('texts.behindPart'),
        aheadPart: tx('texts.aheadPart'),
        battleLost: tx('texts.battleLost'),
        battleQuick: tx('texts.battleQuick'),
        battleWon: tx('texts.battleWon'),
        hunger: tx('texts.hunger'),
        momentumNote: tx('texts.momentumNote'),
        pursuitNote: tx('texts.pursuitNote'),
        tollNote: tx('texts.tollNote'),
    };

    const WORKERS_UPKEEP = 2;
    const UPKEEP_NOTE = tx('UPKEEP_NOTE', WORKERS_UPKEEP);
    // Stats of the republic (0–100), and grain. Grain each season: 3, one
    // more per 15 peasant trust, what the policy chosen changes (the tax in
    // kind leaves the peasants most of what the requisition took), cards.
    // A sent division eats 1, one in reserve half. Under HUNGER (0.75)
    // supplied, soldiers desert next season (ceil((1 − supply) × 6)); a
    // division's share of strength falls to FED (0.5) when starving.
    const economy = {
        stats: { peasants: { start: 60 }, workers: { start: 60 }, cohesion: { start: 60 } },
        food: { start: 6, base: 3, per: ['peasants', 15], fed: 0.5, hunger: 0.75, desert: 6, reserveEats: 0.5 },
        policies: [
            { flag: 'razverstka', label: tx('economy.policies.0.label'), food: 7, each: { peasants: -3 }, unless: 'tax' },
            { flag: 'market', label: tx('economy.policies.1.label'), food: 1, each: { peasants: 2 } },
            // Grain bought on the market does not reach the city rations;
            // the bagmen do.
            { flag: 'market', label: tx('economy.policies.2.label'), each: { workers: -2 } },
            { flag: 'tax', label: tx('economy.policies.3.label'), food: -10, each: { peasants: 8 } },
        ],
        // Peasants and cohesion land before Petrograd's fall, workers after
        // (its −15 joins the season's changes).
        settleOrder: ['peasants', 'cohesion', 'cities', 'workers'],
        // What every season costs. The war empties the cities
        // (hunger, idle factories, the best workers gone to the front); a
        // working class that turns away splits the party (the oppositions
        // of 1919–1920).
        upkeep: [
            { label: tx('economy.upkeep.0.label'), each: { workers: -WORKERS_UPKEEP }, note: UPKEEP_NOTE },
            { when: { stat: ['workers', '<', 45] }, label: tx('economy.upkeep.1.label'), each: { cohesion: -3 }, note: tx('economy.upkeep.1.note') },
        ],
    };

    // Command each season follows the party's cohesion: a united party
    // gives orders that are carried out, a split one argues them away.
    const command = { stat: 'cohesion', tiers: [[70, 4], [40, 3], [20, 2], [0, 1]], note: tx('command.note') };
    // A commissar's strength on his front; below cohesion 30 one fewer.
    const leaders = {
        strength: 1.5,
        fewer: [{ when: { stat: ['cohesion', '<', 30] }, n: 1, note: tx('leaders.fewer.0.note') }],
        // The commissars by name (engine.js personOf). The
        // seasons each sat on a front's or an army's revolutionary military
        // council (or was sent there by the Central Committee); a seat no one
        // fits stays a nameless commissar (civil-war-game.md 판 10).
        people: {
            stalin: {
                who: [tx('leaders.people.stalin.who.0'), 'stalin'], turns: ['tsaritsyn', 'kolchak', 'directive', 'orel', 'counter', 'poland'],
                strength: 2, stats: { cohesion: -1 }, brief: tx('leaders.people.stalin.brief'),
                text: tx('leaders.people.stalin.text'),
            },
            ordzhonikidze: {
                who: [tx('leaders.people.ordzhonikidze.who.0'), 'ordzhonikidze'], turns: ['tsaritsyn', 'orel', 'counter'],
                strength: 1, at: { south: 2 }, brief: tx('leaders.people.ordzhonikidze.brief'),
                text: tx('leaders.people.ordzhonikidze.text'),
            },
            kirov: {
                who: [tx('leaders.people.kirov.who.0'), 'kirov'], turns: ['kolchak', 'directive', 'orel'],
                strength: 1, cushion: 1, brief: tx('leaders.people.kirov.brief'),
                text: tx('leaders.people.kirov.text'),
            },
            smilga: {
                who: [tx('leaders.people.smilga.who.0'), 'smilga'], turns: ['kazan', 'kolchak', 'orel', 'counter', 'poland', 'perekop'],
                strength: 1, steady: 1, brief: tx('leaders.people.smilga.brief'),
                text: tx('leaders.people.smilga.text'),
            },
            'sergei-gusev': {
                who: [tx('leaders.people.sergei-gusev.who.0'), 'sergei-gusev'], turns: ['kolchak', 'directive', 'perekop'],
                strength: 1, unlead: true, brief: tx('leaders.people.sergei-gusev.brief'),
                text: tx('leaders.people.sergei-gusev.text'),
            },
            kuibyshev: {
                who: [tx('leaders.people.kuibyshev.who.0'), 'kuibyshev'], turns: ['kolchak', 'directive'],
                strength: 0.5, at: { east: 2 }, brief: tx('leaders.people.kuibyshev.brief'),
                text: tx('leaders.people.kuibyshev.text'),
            },
            dzerzhinsky: {
                who: [tx('leaders.people.dzerzhinsky.who.0'), 'dzerzhinsky'], turns: ['kolchak', 'poland'],
                strength: 1, stats: { cohesion: 2 }, brief: tx('leaders.people.dzerzhinsky.brief'),
                text: tx('leaders.people.dzerzhinsky.text'),
            },
            'mikhail-lashevich': {
                who: [tx('leaders.people.mikhail-lashevich.who.0'), 'mikhail-lashevich'], turns: ['directive', 'orel'],
                strength: 0.5, at: { northwest: 2 }, brief: tx('leaders.people.mikhail-lashevich.brief'),
                text: tx('leaders.people.mikhail-lashevich.text'),
            },
        },
    };
    // A division's quality: the military specialists make it better.
    // The military opposition's theses: specialists as advisers only.
    const quality = { base: 0.8, mods: [{ when: { flag: 'experts', turnMin: 1 }, add: 0.25 }, { when: { all: [{ flag: 'experts' }, { flag: 'advisers' }] }, add: -0.15 }] };

    // The season's draft: the season's mobilize, then these.
    const mobilize = {
        min: 2, minLabel: tx('mobilize.minLabel'),
        sources: [
            { stat: 'workers', base: 60, per: 10, label: tx('mobilize.sources.0.label') },
            { from: 'deserted', label: tx('mobilize.sources.1.label') },
            { fallen: 'northwest', n: -2, label: tx('mobilize.sources.2.label') },
            { from: 'unrest', label: tx('mobilize.sources.3.label') },
            { from: 'captured', label: tx('mobilize.sources.4.label') },
            { from: 'defected', label: tx('mobilize.sources.5.label') },
            { when: { flag: 'warsawTaken', turn: 'perekop' }, n: 4, label: tx('mobilize.sources.6.label') },
        ],
    };
    // The countryside answers requisition with risings (green armies).
    const unrest = {
        levels: [{ when: { stat: ['peasants', '<', 20] }, n: 5 }, { when: { stat: ['peasants', '<', 35] }, n: 2 }],
        note: tx('unrest.note'),
    };
    // A front's result against history's: STEP of margin per city, SLACK
    // short still holds, MOMENTUM pressure per city lost beyond the last,
    // PURSUIT pressure off per STEP beyond the city gained (CHASE at most),
    // TRANSFER the share a division moved by rail brings.
    // STANDING: pressure per city the front stands behind history
    // (or off per city ahead), once STANDING_FROM or more, STANDING_MAX at
    // most either way: one city off is a slip, two a different war.
    const outcome = { step: 3, slack: 1, momentum: 2, pursuit: 2, chase: 2, transfer: 0.5, standing: 1, standingFrom: 2, standingMax: 3 };
    // Spoils: grain per front the enemy broke on; prisoners, at
    // most MAX divisions a season.
    const spoils = { food: 2, max: 2 };
    // The season's fronts, by the net of the cities they gained or lost,
    // move the workers once a season, a gain less than a loss: victories
    // do not feed the cities. Fronts behind history split the party; being
    // ahead does not unite it.
    const frontMoves = { gained: { workers: 1, label: tx('frontMoves.gained.label') }, lost: { workers: -2, label: tx('frontMoves.lost.label') } };
    const verdict = { behind: { cohesion: -3, label: tx('verdict.behind.label'), note: tx('verdict.behind.note') } };

    // What choices and seasons add to a front, in the order the card lists
    // them; afterBattle ones come after the season's battle.
    const modifiers = [
        { front: 'east', when: { turn: 'kolchak', choice: 'flank' }, strength: -3, label: tx('modifiers.0.label') },
        { front: 'south', when: { turn: 'kolchak', flag: 'tsaritsynGroup' }, pressure: 3, label: tx('modifiers.1.label') },
        { front: 'east', when: { turn: 'kolchak', choice: 'front' }, strength: 3, label: tx('modifiers.2.label') },
        { front: 'east', when: { turn: 'directive', flag: 'flank' }, strength: 7, label: tx('modifiers.3.label') },
        { front: 'south', when: { turn: 'orel', flag: 'turned' }, strength: 5, label: tx('modifiers.4.label'), afterBattle: true },
        { front: 'northwest', when: { turn: 'orel', choice: 'hold' }, strength: 4, label: tx('modifiers.5.label'), afterBattle: true },
        { front: 'northwest', when: { turn: 'orel', choice: 'yield' }, pressure: 6, label: tx('modifiers.6.label'), afterBattle: true },
        { front: 'south', when: { turn: 'orel', choice: 'yield' }, strength: 4, label: tx('modifiers.7.label'), afterBattle: true },
        // With Warsaw taken, France's help to Wrangel dries up.
        { front: 'crimea', when: { flag: 'warsawTaken' }, pressure: -3, label: tx('modifiers.8.label') },
    ];
    // Kolchak regrouping beyond the Urals for two seasons when the pursuit
    // stopped there.
    const extraThreats = [
        { when: { flag: 'turned' }, front: 'east', pressure: { orel: 7, counter: 4 }, foes: ['kolchak'], text: tx('extraThreats.0.text'), who: [tx('extraThreats.0.who.0'), 'alexander-kolchak'] },
    ];
    // Stars after Perekop: the battle won; the lines at least as far as
    // history, season by season; the countryside not driven to revolt.
    const scoring = {
        stars: [
            { id: 'perekop', label: tx('scoring.stars.perekop.label'), when: { won: true } },
            { id: 'history', label: tx('scoring.stars.history.label'), when: { historyDiff: ['>=', 0] } },
            { id: 'peasants', label: tx('scoring.stars.peasants.label'), when: { stat: ['peasants', '>=', 40] } },
        ],
        won: { title: tx('scoring.won.title'), text: tx('scoring.won.text') },
        stalled: { kicker: tx('scoring.stalled.kicker'), title: tx('scoring.stalled.title'), text: tx('scoring.stalled.text') },
    };
    // Where the game is offered outside itself (services/war-promos.js):
    // the CommuLingo pages that carry a card for the whole war or for one
    // battle, each battle's picture and one-line pitch (its card, its own
    // page /games/civil-war/battle/<id>/ and that page's share image). The
    // commanders on a battle's board (units' person) get its card too.
    const promo = {
        pitch: tx('promo.pitch'),
        picture: 'red-wedge',
        events: ['civil-war'],
        battles: {
            simbirsk: { picture: 'czech', terms: ['czechoslovak-legion'],
                pitch: tx('promo.battles.simbirsk.pitch') },
            kazan: { picture: 'battle-kazan', terms: ['kazan-operation-1918', 'battle-of-sviyazhsk-1918', 'trotsky-train'],
                pitch: tx('promo.battles.kazan.pitch') },
            tsaritsyn: { picture: 'battle-tsaritsyn', terms: ['defence-of-tsaritsyn'],
                pitch: tx('promo.battles.tsaritsyn.pitch') },
            ufa: { picture: 'battle-ufa', terms: ['ufa-operation-1919'],
                pitch: tx('promo.battles.ufa.pitch') },
            orel: { picture: 'orel', terms: ['orel-kromy-operation'],
                pitch: tx('promo.battles.orel.pitch') },
            warsaw: { picture: 'battle-warsaw', terms: ['battle-of-warsaw-1920'], events: ['soviet-polish-war'],
                pitch: tx('promo.battles.warsaw.pitch') },
            perekop: { picture: 'battle-perekop', terms: ['perekop-chongar-operation'],
                pitch: tx('promo.battles.perekop.pitch') },
            yegorlyk: { picture: 'battle-yegorlyk', terms: ['first-cavalry-army'],
                pitch: tx('promo.battles.yegorlyk.pitch') },
        },
    };

    // The rehearsal's cards (engine rehearse, ?battle=<id>): Trotsky's
    // train to the heaviest front, no requisition, the party's cohesion
    // kept at 40.
    const rehearsal = { lead: ['train'], skip: ['requisition'], guard: { stat: 'cohesion', min: 40 } };


    // The enemy's commanders: on a front a threat names as his
    // (`lead`), his rule stands in for his army's trait. Each works another
    // way (engine.js leadOf).
    const commanders = {
        kappel: { who: [tx('commanders.kappel.who.0'), 'vladimir-kappel'], faction: 'komuch', trait: { name: tx('commanders.kappel.trait.name'), motion: 'march', kind: 'elastic',
            rule: tx('commanders.kappel.trait.rule'),
            text: tx('commanders.kappel.trait.text') } },
        kolchak: { who: [tx('commanders.kolchak.who.0'), 'alexander-kolchak'], faction: 'kolchak', trait: { name: tx('commanders.kolchak.trait.name'), motion: 'march', kind: 'overreach', by: 2,
            rule: tx('commanders.kolchak.trait.rule'),
            text: tx('commanders.kolchak.trait.text') } },
        denikin: { who: [tx('commanders.denikin.who.0'), 'anton-denikin'], faction: 'denikin', trait: { name: tx('commanders.denikin.trait.name'), motion: 'charge', kind: 'snowball', up: 2, down: 4,
            rule: tx('commanders.denikin.trait.rule'),
            text: tx('commanders.denikin.trait.text') } },
        wrangel: { who: [tx('commanders.wrangel.who.0'), 'pyotr-wrangel'], trait: { name: tx('commanders.wrangel.trait.name'), motion: 'rail', when: { card: 'train' }, by: -3,
            rule: tx('commanders.wrangel.trait.rule'),
            text: tx('commanders.wrangel.trait.text') } },
        yudenich: { who: [tx('commanders.yudenich.who.0'), 'nikolai-yudenich'], faction: 'yudenich', trait: { name: tx('commanders.yudenich.trait.name'), motion: 'charge', kind: 'rout', extra: 1, when: { alloc: ['==', 0] },
            rule: tx('commanders.yudenich.trait.rule'),
            text: tx('commanders.yudenich.trait.text') } },
        pilsudski: { who: [tx('commanders.pilsudski.who.0'), 'jozef-pilsudski'], faction: 'poland', trait: { name: tx('commanders.pilsudski.trait.name'), motion: 'march', kind: 'riposte', by: 4,
            rule: tx('commanders.pilsudski.trait.rule'),
            text: tx('commanders.pilsudski.trait.text') } },
        krasnov: { who: [tx('commanders.krasnov.who.0'), 'pyotr-krasnov'], faction: 'don', trait: { name: tx('commanders.krasnov.trait.name'), motion: 'charge', kind: 'wane', from: 'tsaritsyn', by: 1,
            rule: tx('commanders.krasnov.trait.rule'),
            text: tx('commanders.krasnov.trait.text') } },
        kutepov: { who: [tx('commanders.kutepov.who.0'), 'alexander-kutepov'], faction: 'denikin', trait: { name: tx('commanders.kutepov.trait.name'), motion: 'charge', kind: 'reel',
            rule: tx('commanders.kutepov.trait.rule'),
            text: tx('commanders.kutepov.trait.text') } },
        poole: { who: [tx('commanders.poole.who.0'), 'frederick-poole'], faction: 'allies', trait: { name: tx('commanders.poole.trait.name'), motion: 'sail', kind: 'weary', by: 2,
            rule: tx('commanders.poole.trait.rule'),
            text: tx('commanders.poole.trait.text') } },
        miller: { who: [tx('commanders.miller.who.0'), 'yevgeny-miller'], faction: 'north', trait: { name: tx('commanders.miller.trait.name'), motion: 'march', kind: 'defect', by: 1,
            rule: tx('commanders.miller.trait.rule'),
            text: tx('commanders.miller.trait.text') } },
        maimaevsky: { who: [tx('commanders.maimaevsky.who.0'), 'vladimir-may-mayevsky'], faction: 'denikin', trait: { name: tx('commanders.maimaevsky.trait.name'), motion: 'rail', kind: 'stubborn',
            rule: tx('commanders.maimaevsky.trait.rule'),
            text: tx('commanders.maimaevsky.trait.text') } },
        gajda: { who: [tx('commanders.gajda.who.0'), 'radola-gajda'], faction: 'kolchak', trait: { name: tx('commanders.gajda.trait.name'), motion: 'march', kind: 'brittle', by: 2,
            rule: tx('commanders.gajda.trait.rule'),
            text: tx('commanders.gajda.trait.text') } },
        petliura: { who: [tx('commanders.petliura.who.0'), 'symon-petliura'], faction: 'unr', trait: { name: tx('commanders.petliura.trait.name'), motion: 'march', kind: 'drain', stat: 'peasants', by: -4,
            rule: tx('commanders.petliura.trait.rule'),
            text: tx('commanders.petliura.trait.text') } },
    };
    const leads = {
        // (Krasnov's arms run out from the Tsaritsyn season on, a point more each season: his pressure before that is as much more.)
        czech: { east: 'kappel', volga: 'krasnov', north: 'poole' }, kazan: { east: 'kappel', volga: { lead: 'krasnov', pressure: 3 } },
        tsaritsyn: { east: 'kolchak', volga: { lead: 'krasnov', pressure: 6 } }, kolchak: { east: 'kolchak', volga: { lead: 'krasnov', pressure: 5 }, south: 'maimaevsky' },
        directive: { south: 'denikin', volga: 'wrangel', northwest: 'yudenich', east: { lead: 'gajda', pressure: 7 } },
        orel: { south: 'kutepov', volga: 'wrangel', northwest: 'yudenich', west: 'pilsudski' }, counter: { north: 'miller', northwest: 'yudenich' },
        poland: { west: 'pilsudski', crimea: 'wrangel', southwest: { lead: 'petliura', pressure: 9 } }, perekop: { crimea: 'wrangel' },
    };

    // ── Yegorlykskaya, 25 February – 2 March 1920 ──
    // The season of the counter-offensive had no battle. The 1st Cavalry
    // Army meets Pavlov's Don cavalry in the open on a frosty morning (the
    // 25th, south of Sredny Yegorlyk), the thaw comes that evening, and on
    // 1 March the army with Velikanov's 20th Rifle Division storms the
    // stanitsa the Whites called the 「Yegorlyk fortress」, its armoured
    // trains on the Bataysk–Salsk line. Sources and confidence:
    // scripts/content/war-oob/yegorlyk.md (Budyonny's 「Пройденный путь」 I
    // ch. 14, Kakurin–Vatsetis ch. 12, Denikin's 「Очерки」 V ch. 29, the
    // Russian Wikipedia articles). Rows run north (Mechetinskaya, the
    // railway) to south (the road to Belaya Glina). Terrain: . the snowed
    // steppe (mud from the thaw), b a hollow (balka), E the stanitsa, A
    // Ataman station, S Sredny Yegorlyk, I the Ilovaysky farms.
    const yegorlyk = {
        id: 'yegorlyk', sides: SIDES, kinds: ARMS, ground: 'steppe', front: 'south', final: false,
        scene: { picture: 'battle-yegorlyk' },
        title: tx('yegorlyk.title'), date: tx('yegorlyk.date'),
        settle: tx('yegorlyk.settle'), board: tx('yegorlyk.board'), weatherCalm: tx('yegorlyk.weatherCalm'),
        weather: [{ from: 3, name: tx('yegorlyk.weather.0.name'), note: tx('yegorlyk.weather.0.note'), tiles: { '.': 'm' } }],
        strikeNote: '',
        pushNote: tx('yegorlyk.pushNote'),
        huntNote: tx('yegorlyk.huntNote'),
        legend: [['snow', tx('yegorlyk.legend.0.1')], ['ravine', tx('yegorlyk.legend.1.1')], ['city', tx('yegorlyk.legend.2.1')], ['town', tx('yegorlyk.legend.3.1')]],
        reward: { quick: 6, quickBy: 3, lostBy: -6 },
        map: [
            '............',
            '.....A......',
            '...EE.......',
            'I..EE.......',
            '............',
            '.b......b...',
            '.b..b....b..',
            '....b..S....',
            '......b.....',
            '............',
            '............',
        ],
        voices: [
            { when: 'feat:gai-again', unit: 'rgai', who: [tx('yegorlyk.voices.feat_gai-again.who.0'), 'hayk-bzhishkyan'], text: tx('yegorlyk.voices.feat_gai-again.text') },
            { when: 'feat:out-of-the-gully', unit: 'r6c', who: [tx('yegorlyk.voices.feat_out-of-the-gully.who.0'), 'timoshenko'], text: tx('yegorlyk.voices.feat_out-of-the-gully.text') },
            { when: 'start', unit: ['r4c', 'r6c'], who: [tx('yegorlyk.voices.start.who.0'), 'semyon-budyonny'], text: tx('yegorlyk.voices.start.text') },
            { when: 'start', unit: ['w4d', 'w2d'], by: 'denikin', who: [tx('yegorlyk.voices.start.who.0#2'), 'alexander-pavlov'], text: tx('yegorlyk.voices.start.text#2'), src: [tx('yegorlyk.voices.start.src.0'), 'https://militera.lib.ru/memo/russian/budenny_sm/1_14.html'] },
            { when: 'start', unit: 'r6c', who: [tx('yegorlyk.voices.start.who.0#3'), 'timoshenko'], text: tx('yegorlyk.voices.start.text#3') },
            { when: 'weather', unit: ['r20', 'r50', 'rha'], face: 'red-soldier', text: tx('yegorlyk.voices.weather.text') },
            { when: 'turn:4', unit: ['wtk', 'wpl'], by: 'denikin', text: tx('yegorlyk.voices.turn_4.text') },
            { when: 'feat:tachanka', unit: 'r4c', who: [tx('yegorlyk.voices.feat_tachanka.who.0'), 'oka-gorodovikov'], text: tx('yegorlyk.voices.feat_tachanka.text') },
            { when: 'arrive', unit: ['rgai', 'rbl'], who: [tx('yegorlyk.voices.arrive.who.0'), 'hayk-bzhishkyan'], text: tx('yegorlyk.voices.arrive.text') },
            { when: 'goal', unit: ['r20', 'r50', 'r4c', 'r6c', 'r11c', 'rgai'], face: 'red-soldier', text: tx('yegorlyk.voices.goal.text') },
            { when: 'surrender', unit: ['r20', 'r50', 'r4c', 'r6c'], face: 'red-soldier', text: tx('yegorlyk.voices.surrender.text') },
        ],
        goals: [{ at: [2, 3], name: tx('yegorlyk.goals.0.name') }],
        // The Bataysk–Salsk railway through Ataman station, Bataysk to the west, Tselina and Torgovaya to the east.
        rails: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [1, 10], [1, 11]],
        protect: { at: [10, 5], name: tx('yegorlyk.protect.name') },
        towns: [[tx('yegorlyk.towns.0.0'), 1, 5], [tx('yegorlyk.towns.1.0'), 7, 7], [tx('yegorlyk.towns.2.0'), 3, 0]],
        places: [[tx('yegorlyk.places.0.0'), 0, 4.6], [tx('yegorlyk.places.1.0'), 1, 0.1], [tx('yegorlyk.places.2.0'), 1, 10.4], [tx('yegorlyk.places.3.0'), 10, 3]],
        supply: { player: [[10, 2], [10, 9]], enemy: [[0, 2], [1, 0], [0, 8]] },
        turnLimit: 8,
        lines: {},
        sectors: {},
        terrain: {
            '.': { name: tx('yegorlyk.terrain.dot.name'), cost: 1, def: 0, cls: 'snow' },
            m: { name: tx('yegorlyk.terrain.m.name'), cost: 2, def: 0, cls: 'mud' },
            b: { name: tx('yegorlyk.terrain.b.name'), cost: 2, def: 1, cls: 'ravine' },
            E: { name: tx('yegorlyk.terrain.E.name'), cost: 1, def: 3, fort: 'yegorlyk', cls: 'city' },
            A: { name: tx('yegorlyk.terrain.A.name'), cost: 1, def: 1, cls: 'town' },
            S: { name: tx('yegorlyk.terrain.S.name'), cost: 1, def: 1, cls: 'town' },
            I: { name: tx('yegorlyk.terrain.I.name'), cost: 1, def: 1, cls: 'town' },
        },
        units: [
            { id: 'r6c', tag: tx('yegorlyk.units.r6c.tag'), side: 'red', name: tx('yegorlyk.units.r6c.name'), sub: tx('yegorlyk.units.r6c.sub'), kind: 'cav', at: [7, 1], hp: 10, atk: 5, def: 2, person: [tx('yegorlyk.units.r6c.person.0'), 'timoshenko'],
                feat: { id: 'out-of-the-gully', name: tx('yegorlyk.units.r6c.feat.name'), kind: 'twin', plus: 3, blows: 2, keeps: true, text: tx('yegorlyk.units.r6c.feat.text'), history: tx('yegorlyk.units.r6c.feat.history') } },
            { id: 'r4c', tag: tx('yegorlyk.units.r4c.tag'), side: 'red', name: tx('yegorlyk.units.r4c.name'), sub: tx('yegorlyk.units.r4c.sub'), kind: 'cav', at: [9, 4], hp: 10, atk: 5, def: 2, lead: true, person: [tx('yegorlyk.units.r4c.person.0'), 'oka-gorodovikov'],
                feat: { id: 'tachanka', name: tx('yegorlyk.units.r4c.feat.name'), kind: 'ambush', plus: 3,
                    text: tx('yegorlyk.units.r4c.feat.text'),
                    history: tx('yegorlyk.units.r4c.feat.history') } },
            { id: 'rha', tag: tx('yegorlyk.units.rha.tag'), side: 'red', name: tx('yegorlyk.units.rha.name'), sub: tx('yegorlyk.units.rha.sub'), kind: 'horseart', at: [9, 5], hp: 6, atk: 5, def: 1 },
            { id: 'r20', tag: '20', side: 'red', name: tx('yegorlyk.units.r20.name'), sub: tx('yegorlyk.units.r20.sub'), kind: 'inf', at: [8, 8], hp: 10, atk: 4, def: 3 },
            { id: 'r11c', tag: tx('yegorlyk.units.r11c.tag'), side: 'red', name: tx('yegorlyk.units.r11c.name'), sub: tx('yegorlyk.units.r11c.sub'), kind: 'cav', at: [8, 10], hp: 9, atk: 5, def: 2, card: 'cavalry' },
            { id: 'r50', tag: '50', side: 'red', name: tx('yegorlyk.units.r50.name'), sub: tx('yegorlyk.units.r50.sub'), kind: 'inf', at: [10, 8], hp: 9, atk: 4, def: 3, need: 3 },
            { id: 'rgai', tag: tx('yegorlyk.units.rgai.tag'), side: 'red', name: tx('yegorlyk.units.rgai.name'), sub: tx('yegorlyk.units.rgai.sub'), kind: 'cav', at: [3, 8], hp: 8, atk: 5, def: 2, arrive: 4, person: [tx('yegorlyk.units.rgai.person.0'), 'hayk-bzhishkyan'],
                feat: { id: 'gai-again', name: tx('yegorlyk.units.rgai.feat.name'), kind: 'again',
                    text: tx('yegorlyk.units.rgai.feat.text'),
                    history: tx('yegorlyk.units.rgai.feat.history') } },
            { id: 'rbl', tag: tx('yegorlyk.units.rbl.tag'), side: 'red', name: tx('yegorlyk.units.rbl.name'), sub: tx('yegorlyk.units.rbl.sub'), kind: 'cav', at: [4, 9], hp: 8, atk: 4, def: 2, arrive: 4, need: 3 },
            { id: 'r34', tag: '34', side: 'red', name: tx('yegorlyk.units.r34.name'), sub: tx('yegorlyk.units.r34.sub'), kind: 'inf', at: [10, 5], hp: 8, atk: 3, def: 3 },
            { id: 'w4d', tag: tx('yegorlyk.units.w4d.tag'), look: 'cossack', side: 'white', name: tx('yegorlyk.units.w4d.name'), sub: tx('yegorlyk.units.w4d.sub'), kind: 'cossack', at: [4, 2], hp: 9, atk: 5, def: 2, role: 'push' },
            { id: 'w2d', tag: tx('yegorlyk.units.w2d.tag'), look: 'cossack', side: 'white', name: tx('yegorlyk.units.w2d.name'), sub: tx('yegorlyk.units.w2d.sub'), kind: 'cossack', at: [4, 7], hp: 9, atk: 5, def: 2, role: 'push' },
            { id: 'wof', tag: tx('yegorlyk.units.wof.tag'), look: 'officer', side: 'white', name: tx('yegorlyk.units.wof.name'), sub: tx('yegorlyk.units.wof.sub'), kind: 'cav', at: [3, 5], hp: 8, atk: 6, def: 2, role: 'hunt' },
            { id: 'wpl', tag: tx('yegorlyk.units.wpl.tag'), look: 'cossack', side: 'white', name: tx('yegorlyk.units.wpl.name'), sub: tx('yegorlyk.units.wpl.sub'), kind: 'garrison', at: [2, 3], hp: 9, atk: 3, def: 3, role: 'hold' },
            { id: 'wtr1', tag: tx('yegorlyk.units.wtr1.tag'), side: 'white', name: tx('yegorlyk.units.wtr1.name'), sub: tx('yegorlyk.units.wtr1.sub'), kind: 'art', rail: true, at: [1, 2], hp: 7, atk: 4, def: 3, railMv: 4, role: 'hold' },
            { id: 'wtr2', tag: tx('yegorlyk.units.wtr2.tag'), side: 'white', name: tx('yegorlyk.units.wtr2.name'), sub: tx('yegorlyk.units.wtr2.sub'), kind: 'art', rail: true, at: [1, 6], hp: 7, atk: 4, def: 3, railMv: 4, role: 'hold' },
            { id: 'wkt', tag: tx('yegorlyk.units.wkt.tag'), look: 'officer', side: 'white', name: tx('yegorlyk.units.wkt.name'), sub: tx('yegorlyk.units.wkt.sub'), kind: 'inf', at: [2, 4], hp: 9, atk: 4, def: 3, role: 'field', reach: 1 },
            { id: 'wtk', tag: tx('yegorlyk.units.wtk.tag'), look: 'cossack', side: 'white', name: tx('yegorlyk.units.wtk.name'), sub: tx('yegorlyk.units.wtk.sub'), kind: 'cossack', at: [5, 0], hp: 8, atk: 5, def: 2, role: 'hunt', arrive: 3 },
        ],
        summary: tx('yegorlyk.summary'),
        brief: [
            tx('yegorlyk.brief.0'),
            tx('yegorlyk.brief.1'),
        ],
        mission: {
            result: [
                [tx('yegorlyk.mission.result.0.0'), tx('yegorlyk.mission.result.0.1')],
                [tx('yegorlyk.mission.result.1.0'), tx('yegorlyk.mission.result.1.1')],
            ],
            arrive: [
                [tx('yegorlyk.mission.arrive.0.0'), tx('yegorlyk.mission.arrive.0.1')],
                [tx('yegorlyk.mission.arrive.1.0'), tx('yegorlyk.mission.arrive.1.1')],
            ],
            board: [
                [tx('yegorlyk.mission.board.0.0'), tx('yegorlyk.mission.board.0.1')],
                [tx('yegorlyk.mission.board.1.0'), tx('yegorlyk.mission.board.1.1')],
                [tx('yegorlyk.mission.board.2.0'), tx('yegorlyk.mission.board.2.1')],
                [tx('yegorlyk.mission.board.3.0'), tx('yegorlyk.mission.board.3.1')],
            ],
        },
        history: tx('yegorlyk.history'),
    };


    const battles = { simbirsk, kazan, tsaritsyn, ufa, orel, warsaw, perekop, yegorlyk };
    const data = {
        id: 'civil-war', title: tx('data.title'), saveVersion: 1, edition: 15, factions, troops, fronts, frontOrder, startLines, cards, turns, battles, epilogue,
        map, ui, portraits, pictures, pictureDir: '/images/civil-war/', roles, glossary,
        commanders, leads, texts, economy, command, leaders, quality, mobilize, unrest, outcome, spoils, frontMoves, verdict, modifiers, extraThreats, scoring, rehearsal, promo,
    };
    if (typeof module === 'object' && module.exports) module.exports = data;
    else (root.WarScenarios = root.WarScenarios || {})[data.id] = data;
})(typeof window !== 'undefined' ? window : globalThis);
