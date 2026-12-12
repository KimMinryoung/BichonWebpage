/* global module, require, __dirname */
/* Scenario of 「조국 전선 1941–1945」: the Great Patriotic War from 22 June
   1941 to Berlin, played from the Stavka's seat. The war's content and its
   rules as data (the end of this file); the engine that runs them is
   war/engine.js (schema in dev_docs/war-engine.md). Dates, names and the
   "역사에서는" notes follow the CommuLingo event
   /commulingo/events/great-patriotic-war and its neighbours.

   Fronts are city chains from the inner city (the one the Red Army must
   not lose) outward to the enemy's capital; a front's line is how many of
   them the Red Army holds, and history[] is that number at the end of each
   season. A threat's pressure is the strength the Red Army needed to do as
   well as it did in history. The strategic unit (the engine's division) is
   an army here, the leader token a representative of the Stavka, the food
   the front's supply of shells and fuel. */
(function (root) {
    'use strict';

    // The scenario's words are data (data/war/scenarios/great-patriotic-war.json,
    // services/war-text.js; dev_docs/war-engine.md 「화면 문구」): tx(key, …values)
    // is the text of key with its values filled in (war/words.js). A browser has them from
    // /games/war-text/great-patriotic-war.js, loaded before this file.
    const node = typeof module === 'object' && module.exports;
    const tx = (node ? require('../words') : root.WarWords).of(node
        ? require('../../../../services/war-text').scenarioWords('great-patriotic-war', __dirname)
        : (root.WarScenarioText || {})['great-patriotic-war'] || {});

    const P = id => '/commulingo/people/' + id;
    const T = id => '/commulingo/terms/' + id;
    const E = id => '/commulingo/events/' + id;
    const D_ = id => '/commulingo/docs/' + id;
    // Where the speakers' words are written (scripts/content/gpw-game/sources.md):
    // memoirs and document collections on militera, Stalin's works vol. 15.
    const ML = page => 'https://militera.lib.ru/' + page + '.html';
    const ST = n => `https://www.marxists.org/russkij/stalin/t15/t15_${n}.htm`;

    // ── Fronts ──
    // Seasons (index): 0 1941.6–9, 1 1941.10–1942.1, 2 1942.2–4, 3 1942.5–7,
    // 4 1942.8–11, 5 1942.11–1943.3, 6 1943.4–8, 7 1943.9–12, 8 1944.1–5,
    // 9 1944.6–8, 10 1944.9–1945.1, 11 1945.2–5.
    const fronts = {
        north: {
            name: tx('fronts.north.name'), short: tx('fronts.north.short'),
            cities: [[tx('fronts.north.cities.0.0'), 59.94, 30.31], [tx('fronts.north.cities.1.0'), 58.52, 31.27], [tx('fronts.north.cities.2.0'), 57.82, 28.33], [tx('fronts.north.cities.3.0'), 56.95, 24.11], [tx('fronts.north.cities.4.0'), 54.71, 20.51]],
            history: [1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 4, 5],
            holders: ['agn', 'agn', 'agn', 'agn', 'agn', 'agn', 'agn', 'agn', 'agn', 'agn', 'agn', 'agn'],
            // Leningrad lost: the Baltic Fleet, the city's works and its
            // people. It can be taken back.
            onLost: {
                at: 0, label: tx('fronts.north.onLost.label'), effects: { industry: -10, staff: -10 },
                note: tx('fronts.north.onLost.note'),
                regained: tx('fronts.north.onLost.regained'),
            },
        },
        west: {
            name: tx('fronts.west.name'), short: tx('fronts.west.short'),
            cities: [[tx('fronts.west.cities.0.0'), 55.89, 37.43], [tx('fronts.west.cities.1.0'), 55.50, 36.03], [tx('fronts.west.cities.2.0'), 55.21, 34.30], [tx('fronts.west.cities.3.0'), 54.78, 32.05], [tx('fronts.west.cities.4.0'), 53.90, 27.57], [tx('fronts.west.cities.5.0'), 52.10, 23.70], [tx('fronts.west.cities.6.0'), 52.23, 21.01], [tx('fronts.west.cities.7.0'), 52.52, 13.40]],
            history: [3, 2, 2, 2, 2, 3, 3, 4, 4, 6, 7, 8],
            holders: ['agc', 'agc', 'agc', 'agc', 'agc', 'agc', 'agc', 'agc', 'agc', 'agc', 'agc', 'agc'],
            // Khimki, the capital's north-western gate, lost: Moscow falls.
            defeat: { at: 0, outcome: { kind: 'moscow', title: tx('fronts.west.defeat.outcome.title'), text: tx('fronts.west.defeat.outcome.text') } },
        },
        southwest: {
            name: tx('fronts.southwest.name'), short: tx('fronts.southwest.short'),
            cities: [[tx('fronts.southwest.cities.0.0'), 51.67, 39.20], [tx('fronts.southwest.cities.1.0'), 49.99, 36.23], [tx('fronts.southwest.cities.2.0'), 50.45, 30.52], [tx('fronts.southwest.cities.3.0'), 49.84, 24.03], [tx('fronts.southwest.cities.4.0'), 50.06, 19.94], [tx('fronts.southwest.cities.5.0'), 50.08, 14.44]],
            history: [2, 1, 1, 1, 1, 1, 2, 3, 3, 4, 5, 6],
            holders: ['ags', 'ags', 'ags', 'ags', 'ags', 'ags', 'ags', 'ags', 'ags', 'ags', 'agc', 'agc'],
        },
        south: {
            name: tx('fronts.south.name'), short: tx('fronts.south.short'),
            cities: [[tx('fronts.south.cities.0.0'), 48.71, 44.51], [tx('fronts.south.cities.1.0'), 47.24, 39.71], [tx('fronts.south.cities.2.0'), 48.00, 37.80], [tx('fronts.south.cities.3.0'), 46.48, 30.73], [tx('fronts.south.cities.4.0'), 44.43, 26.10], [tx('fronts.south.cities.5.0'), 47.50, 19.04], [tx('fronts.south.cities.6.0'), 48.21, 16.37]],
            history: [4, 2, 2, 1, 1, 2, 2, 3, 4, 5, 5, 7],
            holders: ['romania', 'ags', 'ags', 'ags', 'ags', 'ags', 'ags', 'ags', 'romania', 'hungary', 'hungary', 'hungary'],
            // Stalingrad lost: the Volga cut, the oil of the Caucasus with it.
            onLost: {
                at: 0, label: tx('fronts.south.onLost.label'), effects: { industry: -12, staff: -8 },
                note: tx('fronts.south.onLost.note'),
                regained: tx('fronts.south.onLost.regained'),
            },
        },
        caucasus: {
            name: tx('fronts.caucasus.name'), short: tx('fronts.caucasus.short'),
            cities: [[tx('fronts.caucasus.cities.0.0'), 43.32, 45.69], [tx('fronts.caucasus.cities.1.0'), 45.04, 38.98], [tx('fronts.caucasus.cities.2.0'), 44.62, 33.53]],
            history: [3, 3, 3, 2, 1, 2, 2, 2, 3, 3, 3, 3],
            holders: ['ags', 'ags', 'ags', 'ags', 'aga', 'aga', 'aga', 'aga', 'aga', 'aga', 'aga', 'aga'],
            onLost: {
                at: 0, label: tx('fronts.caucasus.onLost.label'), effects: { industry: -10 },
                note: tx('fronts.caucasus.onLost.note'),
                regained: tx('fronts.caucasus.onLost.regained'),
            },
        },
    };

    // ── The enemy ──
    const GERMAN = ['#000000', '#ffffff', '#dd0000'];
    const factions = {
        agn: {
            name: tx('factions.agn.name'), short: tx('factions.agn.short'), kind: 'axis', flag: GERMAN, sign: 'balkenkreuz',
            note: tx('factions.agn.note'),
            trait: { name: tx('factions.agn.trait.name'), motion: 'march', when: { leader: false }, by: 2, rule: tx('factions.agn.trait.rule'), text: tx('factions.agn.trait.text') },
            cries: { beaten: tx('factions.agn.cries.beaten'), surging: tx('factions.agn.cries.surging') },
            spoils: tx('factions.agn.spoils'),
        },
        agc: {
            name: tx('factions.agc.name'), short: tx('factions.agc.short'), kind: 'axis', flag: GERMAN, sign: 'balkenkreuz', link: T('blitzkrieg'),
            note: tx('factions.agc.note'),
            trait: { name: tx('factions.agc.trait.name'), motion: 'charge', when: { not: { card: 'reserve' } }, by: 2, rule: tx('factions.agc.trait.rule'), text: tx('factions.agc.trait.text') },
            cries: { beaten: tx('factions.agc.cries.beaten'), surging: tx('factions.agc.cries.surging') },
            spoils: tx('factions.agc.spoils'),
        },
        ags: {
            name: tx('factions.ags.name'), short: tx('factions.ags.short'), kind: 'axis', flag: GERMAN, sign: 'balkenkreuz',
            note: tx('factions.ags.note'),
            trait: { name: tx('factions.ags.trait.name'), motion: 'charge', when: { alloc: ['<', 3] }, by: 2, rule: tx('factions.ags.trait.rule'), text: tx('factions.ags.trait.text') },
            cries: { beaten: tx('factions.ags.cries.beaten'), surging: tx('factions.ags.cries.surging') },
            spoils: tx('factions.ags.spoils'),
        },
        aga: {
            name: tx('factions.aga.name'), short: tx('factions.aga.short'), kind: 'axis', flag: GERMAN, sign: 'iron-cross', link: T('case-blue-fall-blau'),
            note: tx('factions.aga.note'),
            trait: { name: tx('factions.aga.trait.name'), motion: 'march', when: { stat: ['industry', '<', 50] }, by: 2, rule: tx('factions.aga.trait.rule'), text: tx('factions.aga.trait.text') },
            cries: { beaten: tx('factions.aga.cries.beaten'), surging: tx('factions.aga.cries.surging') },
            spoils: tx('factions.aga.spoils'),
        },
        romania: {
            name: tx('factions.romania.name'), short: tx('factions.romania.short'), kind: 'axis', flag: ['#002b7f', '#fcd116', '#ce1126'], sign: 'mihai', link: E('romania-1944-1948'),
            note: tx('factions.romania.note'),
            trait: { name: tx('factions.romania.trait.name'), motion: 'march', when: { leader: true }, by: -2, rule: tx('factions.romania.trait.rule'), text: tx('factions.romania.trait.text') },
            cries: { beaten: tx('factions.romania.cries.beaten'), surging: tx('factions.romania.cries.surging') },
            spoils: tx('factions.romania.spoils'),
        },
        hungary: {
            name: tx('factions.hungary.name'), short: tx('factions.hungary.short'), kind: 'axis', flag: ['#ce2939', '#ffffff', '#477050'], sign: 'double-cross', link: E('hungary-1944-1945'),
            note: tx('factions.hungary.note'),
            trait: { name: tx('factions.hungary.trait.name'), motion: 'march', when: { stat: ['staff', '<', 50] }, by: 2, rule: tx('factions.hungary.trait.rule'), text: tx('factions.hungary.trait.text') },
            cries: { beaten: tx('factions.hungary.cries.beaten'), surging: tx('factions.hungary.cries.surging') },
            spoils: tx('factions.hungary.spoils'),
        },
    };

    // ── The Red Army's armies (the season's army) ──
    const troops = {
        border: { name: tx('troops.border.name'), link: T('red-army'), note: tx('troops.border.note') },
        reserve: { name: tx('troops.reserve.name'), link: T('stavka'), note: tx('troops.reserve.note') },
        militia: { name: tx('troops.militia.name'), link: T('destruction-battalions'), note: tx('troops.militia.note') },
        siberian: { name: tx('troops.siberian.name'), link: T('sorge-incident'), note: tx('troops.siberian.note') },
        rifle: { name: tx('troops.rifle.name'), link: T('red-army'), note: tx('troops.rifle.note') },
        shock: { name: tx('troops.shock.name'), link: T('deep-operation'), note: tx('troops.shock.note') },
        guards: { name: tx('troops.guards.name'), link: T('soviet-guards'), note: tx('troops.guards.note') },
        tank: { name: tx('troops.tank.name'), link: T('deep-operation'), note: tx('troops.tank.note') },
        air: { name: tx('troops.air.name'), link: T('air-army-soviet'), note: tx('troops.air.note') },
        polish: { name: tx('troops.polish.name'), link: E('poland-1944-1948'), note: tx('troops.polish.note') },
    };

    const frontOrder = ['north', 'west', 'southwest', 'south', 'caucasus'];
    const moscow = [tx('moscow.0'), 55.76, 37.62];
    const startLines = { north: 4, west: 6, southwest: 4, south: 4, caucasus: 3 };

    // ── Advisers' cards ──
    const cards = {
        reserve: {
            title: tx('cards.reserve.title'), short: tx('cards.reserve.short'), glyph: 'reserve', onRail: true, advisor: [tx('cards.reserve.advisor.0'), 'boris-shaposhnikov'], cost: 1, target: 'front', bonus: 3,
            text: tx('cards.reserve.text'),
            note: tx('cards.reserve.note'),
            link: [tx('cards.reserve.link.0'), T('stavka')],
        },
        militia: {
            title: tx('cards.militia.title'), short: tx('cards.militia.short'), advisor: [tx('cards.militia.advisor.0'), 'alexander-shcherbakov'], cost: 1, divisions: 2, manpower: -5,
            text: tx('cards.militia.text'),
            note: tx('cards.militia.note'),
            link: [tx('cards.militia.link.0'), T('destruction-battalions')],
        },
        fareast: {
            title: tx('cards.fareast.title'), short: tx('cards.fareast.short'), advisor: [tx('cards.fareast.advisor.0'), 'sorge'], cost: 1, divisions: 2, flag: 'fareast',
            text: tx('cards.fareast.text'),
            note: tx('cards.fareast.note'),
            link: [tx('cards.fareast.link.0'), T('sorge-incident')],
        },
        guards: {
            title: tx('cards.guards.title'), short: tx('cards.guards.short'), advisor: [tx('cards.guards.advisor.0'), 'zhukov'], cost: 1, staff: 4, flag: 'guards',
            text: tx('cards.guards.text'),
            note: tx('cards.guards.note'),
            link: [tx('cards.guards.link.0'), T('soviet-guards')],
        },
        labour: {
            title: tx('cards.labour.title'), short: tx('cards.labour.short'), advisor: [tx('cards.labour.advisor.0'), 'voznesensky'], cost: 1, industry: 5, manpower: -3,
            text: tx('cards.labour.text'),
            note: tx('cards.labour.note'),
            link: [tx('cards.labour.link.0'), T('soviet-evacuation-1941')],
        },
        airarmy: {
            title: tx('cards.airarmy.title'), short: tx('cards.airarmy.short'), glyph: 'plane', advisor: [tx('cards.airarmy.advisor.0'), 'alexander-novikov'], cost: 1, target: 'front', bonus: 2,
            text: tx('cards.airarmy.text'),
            note: tx('cards.airarmy.note'),
            link: [tx('cards.airarmy.link.0'), T('red-army')],
        },
        tankform: {
            title: tx('cards.tankform.title'), short: tx('cards.tankform.short'), advisor: [tx('cards.tankform.advisor.0'), 'pavel-rotmistrov'], cost: 1, divisions: -2, flag: 'tankArmies',
            text: tx('cards.tankform.text'),
            note: tx('cards.tankform.note'),
            link: [tx('cards.tankform.link.0'), T('deep-operation')],
        },
        tankarmy: {
            title: tx('cards.tankarmy.title'), short: tx('cards.tankarmy.short'), glyph: 'tank', advisor: [tx('cards.tankarmy.advisor.0'), 'pavel-rybalko'], cost: 0, target: 'front', bonus: 4, requires: 'tankArmies',
            historyAt: { kursk: 'southwest', dnieper: 'southwest', korsun: 'southwest', bagration: 'west', vistula: 'west', berlin: 'west' },
            text: tx('cards.tankarmy.text'),
            note: tx('cards.tankarmy.note'),
            link: [tx('cards.tankarmy.link.0'), T('deep-operation')],
        },
        partisans: {
            title: tx('cards.partisans.title'), short: tx('cards.partisans.short'), advisor: [tx('cards.partisans.advisor.0'), 'panteleimon-ponomarenko'], cost: 1, calm: { fronts: ['west', 'southwest'], by: 2 },
            text: tx('cards.partisans.text'),
            note: tx('cards.partisans.note'),
            link: [tx('cards.partisans.link.0'), T('rail-war')],
        },
        pause: {
            title: tx('cards.pause.title'), short: tx('cards.pause.short'), advisor: [tx('cards.pause.advisor.0'), 'aleksei-antonov'], cost: 1, manpower: 4, food: -3,
            text: tx('cards.pause.text'),
            note: tx('cards.pause.note'),
            link: [tx('cards.pause.link.0'), T('stavka')],
        },
        lendlease: {
            title: tx('cards.lendlease.title'), short: tx('cards.lendlease.short'), advisor: [tx('cards.lendlease.advisor.0'), 'molotov'], cost: 1, food: 3,
            text: tx('cards.lendlease.text'),
            note: tx('cards.lendlease.note'),
            link: [tx('cards.lendlease.link.0'), T('lend-lease')],
        },
    };

    // ── The twelve seasons ──
    const turns = [
        {
            // phase: the map's history layer the season ends on (map.phases), 2026-12-06:
            // without it the layer never showed and the whole map read as the enemy's.
            id: 'barbarossa', date: tx('turns.barbarossa.date'), end: [1941, 9], phase: 1, title: tx('turns.barbarossa.title'),
            scene: {
                picture: 'barbarossa', poster: 'poster-militia',
                lead: tx('turns.barbarossa.scene.lead'),
                witness: { as: tx('turns.barbarossa.scene.witness.as'), text: tx('turns.barbarossa.scene.witness.text'), src: [tx('turns.barbarossa.scene.witness.src.0'), ML('docs/da/nko_1941-1942/03')] },
            },
            mobilize: 10, commissars: 1, army: [['border', 6], ['reserve', 4]], battle: 'yelnya',
            brief: [
                tx('turns.barbarossa.brief.0'),
                tx('turns.barbarossa.brief.1'),
            ],
            voices: [
                { who: [tx('turns.barbarossa.voices.0.who.0'), 'molotov'], at: 'moscow', text: tx('turns.barbarossa.voices.0.text'), src: [tx('turns.barbarossa.voices.0.src.0'), 'https://ru.wikisource.org/wiki/%D0%92%D1%8B%D1%81%D1%82%D1%83%D0%BF%D0%BB%D0%B5%D0%BD%D0%B8%D0%B5_%D0%92._%D0%9C._%D0%9C%D0%BE%D0%BB%D0%BE%D1%82%D0%BE%D0%B2%D0%B0_%D0%BF%D0%BE_%D1%80%D0%B0%D0%B4%D0%B8%D0%BE_22_%D0%B8%D1%8E%D0%BD%D1%8F_1941_%D0%B3.'] },
                { by: 'agc', who: [tx('turns.barbarossa.voices.1.who.0'), 'adolf-hitler'], at: 'west', text: tx('turns.barbarossa.voices.1.text'), src: [tx('turns.barbarossa.voices.1.src.0'), 'https://www.freitag.de/autoren/lutz-herden/1941-die-killer-kommen'] },
                { who: [tx('turns.barbarossa.voices.2.who.0'), 'stalin'], at: 'moscow', text: tx('turns.barbarossa.voices.2.text'), src: [tx('turns.barbarossa.voices.2.src.0'), ST('07')] },
                { by: 'ags', at: 'southwest', text: tx('turns.barbarossa.voices.3.text') },
            ],
            threats: {
                north: { pressure: 3, foes: ['agn'], text: tx('turns.barbarossa.threats.north.text'), who: [tx('turns.barbarossa.threats.north.who.0'), 'wilhelm-ritter-von-leeb'] },
                west: { pressure: 5, foes: ['agc'], text: tx('turns.barbarossa.threats.west.text'), who: [tx('turns.barbarossa.threats.west.who.0'), 'heinz-guderian'] },
                southwest: { pressure: 2, foes: ['ags'], text: tx('turns.barbarossa.threats.southwest.text'), who: [tx('turns.barbarossa.threats.southwest.who.0'), 'mikhail-kirponos'] },
            },
            cards: ['reserve', 'militia', 'guards'],
            incident: {
                id: 'evacuation', title: tx('turns.barbarossa.incident.title'), who: [tx('turns.barbarossa.incident.who.0'), 'voznesensky'],
                text: tx('turns.barbarossa.incident.text'),
                talk: [
                    { who: [tx('turns.barbarossa.incident.talk.0.who.0'), 'voznesensky'], text: tx('turns.barbarossa.incident.talk.0.text') },
                    { who: [tx('turns.barbarossa.incident.talk.1.who.0'), 'timoshenko'], text: tx('turns.barbarossa.incident.talk.1.text') },
                ],
                options: [
                    { id: 'evacuate', label: tx('turns.barbarossa.incident.options.evacuate.label'), divisions: -1, flag: 'evacuated', effect: tx('turns.barbarossa.incident.options.evacuate.effect') },
                    { id: 'trains', label: tx('turns.barbarossa.incident.options.trains.label'), industry: -8, effect: tx('turns.barbarossa.incident.options.trains.effect') },
                ],
                history: 'evacuate',
                after: tx('turns.barbarossa.incident.after'),
                links: [[tx('turns.barbarossa.incident.links.0.0'), T('soviet-evacuation-1941')], [tx('turns.barbarossa.incident.links.1.0'), T('tankograd')], [tx('turns.barbarossa.incident.links.2.0'), P('voznesensky')]],
            },
            choice: {
                title: tx('turns.barbarossa.choice.title'), who: [tx('turns.barbarossa.choice.who.0'), 'vasilevsky'],
                text: tx('turns.barbarossa.choice.text'),
                talk: [
                    { who: [tx('turns.barbarossa.choice.talk.0.who.0'), 'vasilevsky'], text: tx('turns.barbarossa.choice.talk.0.text') },
                    { who: [tx('turns.barbarossa.choice.talk.1.who.0'), 'stalin'], text: tx('turns.barbarossa.choice.talk.1.text') },
                    { who: [tx('turns.barbarossa.choice.talk.2.who.0'), 'semyon-budyonny'], text: tx('turns.barbarossa.choice.talk.2.text') },
                ],
                options: [
                    { id: 'hold', label: tx('turns.barbarossa.choice.options.hold.label'), effect: tx('turns.barbarossa.choice.options.hold.effect') },
                    { id: 'withdraw', label: tx('turns.barbarossa.choice.options.withdraw.label'), flag: 'kievSaved', manpower: 6, staff: 3, effect: tx('turns.barbarossa.choice.options.withdraw.effect') },
                ],
                history: 'hold',
                after: tx('turns.barbarossa.choice.after'),
                links: [[tx('turns.barbarossa.choice.links.0.0'), T('operation-barbarossa')], [tx('turns.barbarossa.choice.links.1.0'), P('mikhail-kirponos')], [tx('turns.barbarossa.choice.links.2.0'), P('zhukov')]],
            },
            after: tx('turns.barbarossa.after'),
            links: [[tx('turns.barbarossa.links.0.0'), E('great-patriotic-war')], [tx('turns.barbarossa.links.1.0'), T('operation-barbarossa')], [tx('turns.barbarossa.links.2.0'), T('blitzkrieg')], [tx('turns.barbarossa.links.3.0'), E('siege-of-leningrad')]],
        },
        {
            id: 'typhoon', date: tx('turns.typhoon.date'), end: [1942, 1], phase: 2, title: tx('turns.typhoon.title'),
            scene: {
                picture: 'moscow-defence', poster: 'poster-napoleon',
                lead: tx('turns.typhoon.scene.lead'),
                witness: { as: tx('turns.typhoon.scene.witness.as'), text: tx('turns.typhoon.scene.witness.text'), src: [tx('turns.typhoon.scene.witness.src.0'), ST(11)] },
            },
            mobilize: 10, commissars: 1, army: [['reserve', 5], ['militia', 2], ['siberian', 3]], battle: 'moscow',
            brief: [
                tx('turns.typhoon.brief.0'),
                tx('turns.typhoon.brief.1'),
            ],
            voices: [
                { who: [tx('turns.typhoon.voices.0.who.0'), 'zhukov'], at: 'west', text: tx('turns.typhoon.voices.0.text'), src: [tx('turns.typhoon.voices.0.src.0'), ML('memo/russian/rokossovsky/06')] },
                { by: 'agc', who: [tx('turns.typhoon.voices.1.who.0'), 'heinz-guderian'], at: 'west', text: tx('turns.typhoon.voices.1.text'), src: [tx('turns.typhoon.voices.1.src.0'), ML('memo/german/guderian/06')] },
                { who: [tx('turns.typhoon.voices.2.who.0'), 'stalin'], at: 'moscow', text: tx('turns.typhoon.voices.2.text'), src: [tx('turns.typhoon.voices.2.src.0'), ST(14)] },
                { by: 'agn', at: 'north', text: tx('turns.typhoon.voices.3.text') },
            ],
            threats: {
                west: { pressure: 5, foes: ['agc'], text: tx('turns.typhoon.threats.west.text'), who: [tx('turns.typhoon.threats.west.who.0'), 'heinz-guderian'] },
                north: { pressure: 2, foes: ['agn'], text: tx('turns.typhoon.threats.north.text'), who: [tx('turns.typhoon.threats.north.who.0'), 'wilhelm-ritter-von-leeb'] },
                south: { pressure: 3, foes: ['ags'], text: tx('turns.typhoon.threats.south.text'), who: [tx('turns.typhoon.threats.south.who.0'), 'timoshenko'] },
            },
            cards: ['reserve', 'militia', 'fareast', 'guards', 'labour'],
            choice: {
                title: tx('turns.typhoon.choice.title'), who: [tx('turns.typhoon.choice.who.0'), 'boris-shaposhnikov'],
                text: tx('turns.typhoon.choice.text'),
                talk: [
                    { who: [tx('turns.typhoon.choice.talk.0.who.0'), 'konstantin-rokossovsky'], text: tx('turns.typhoon.choice.talk.0.text') },
                    { who: [tx('turns.typhoon.choice.talk.1.who.0'), 'boris-shaposhnikov'], text: tx('turns.typhoon.choice.talk.1.text') },
                    { who: [tx('turns.typhoon.choice.talk.2.who.0'), 'zhukov'], text: tx('turns.typhoon.choice.talk.2.text') },
                ],
                options: [
                    { id: 'hoard', label: tx('turns.typhoon.choice.options.hoard.label'), flag: 'reservesKept', effect: tx('turns.typhoon.choice.options.hoard.effect') },
                    { id: 'commit', label: tx('turns.typhoon.choice.options.commit.label'), effect: tx('turns.typhoon.choice.options.commit.effect') },
                ],
                history: 'hoard',
                after: tx('turns.typhoon.choice.after'),
                links: [[tx('turns.typhoon.choice.links.0.0'), T('stavka')], [tx('turns.typhoon.choice.links.1.0'), P('konstantin-rokossovsky')], [tx('turns.typhoon.choice.links.2.0'), P('boris-shaposhnikov')]],
            },
            after: tx('turns.typhoon.after'),
            links: [[tx('turns.typhoon.links.0.0'), E('great-patriotic-war')], [tx('turns.typhoon.links.1.0'), T('road-of-life')], [tx('turns.typhoon.links.2.0'), T('sorge-incident')], [tx('turns.typhoon.links.3.0'), P('zhukov')]],
        },
        {
            id: 'general', date: tx('turns.general.date'), end: [1942, 4], phase: 2, title: tx('turns.general.title'),
            scene: {
                picture: 'general-offensive', poster: 'poster-motherland',
                lead: tx('turns.general.scene.lead'),
            },
            mobilize: 11, commissars: 1, army: [['rifle', 7], ['shock', 3], ['guards', 1]],
            brief: [
                tx('turns.general.brief.0'),
                tx('turns.general.brief.1'),
            ],
            voices: [
                { who: [tx('turns.general.voices.0.who.0'), 'stalin'], at: 'moscow', text: tx('turns.general.voices.0.text'), src: [tx('turns.general.voices.0.src.0'), ST(15)] },
                { who: [tx('turns.general.voices.1.who.0'), 'voznesensky'], at: 'moscow', text: tx('turns.general.voices.1.text') },
                { by: 'agc', who: [tx('turns.general.voices.2.who.0'), 'walter-model'], at: 'west', text: tx('turns.general.voices.2.text') },
                { by: 'agn', at: 'north', text: tx('turns.general.voices.3.text') },
            ],
            threats: {
                west: { pressure: 3, foes: ['agc'], text: tx('turns.general.threats.west.text'), who: [tx('turns.general.threats.west.who.0'), 'walter-model'] },
                north: { pressure: 2, foes: ['agn'], text: tx('turns.general.threats.north.text'), who: [tx('turns.general.threats.north.who.0'), 'kirill-meretskov'] },
                southwest: { pressure: 2, foes: ['ags'], text: tx('turns.general.threats.southwest.text'), who: [tx('turns.general.threats.southwest.who.0'), 'timoshenko'] },
            },
            cards: ['reserve', 'guards', 'labour'],
            choice: {
                title: tx('turns.general.choice.title'), who: [tx('turns.general.choice.who.0'), 'stalin'],
                text: tx('turns.general.choice.text'),
                talk: [
                    { who: [tx('turns.general.choice.talk.0.who.0'), 'stalin'], text: tx('turns.general.choice.talk.0.text') },
                    { who: [tx('turns.general.choice.talk.1.who.0'), 'zhukov'], text: tx('turns.general.choice.talk.1.text') },
                    { who: [tx('turns.general.choice.talk.2.who.0'), 'voznesensky'], text: tx('turns.general.choice.talk.2.text') },
                ],
                options: [
                    { id: 'everywhere', label: tx('turns.general.choice.options.everywhere.label'), effect: tx('turns.general.choice.options.everywhere.effect') },
                    { id: 'concentrate', label: tx('turns.general.choice.options.concentrate.label'), manpower: 5, staff: -3, effect: tx('turns.general.choice.options.concentrate.effect') },
                ],
                history: 'everywhere',
                after: tx('turns.general.choice.after'),
                links: [[tx('turns.general.choice.links.0.0'), T('rzhev')], [tx('turns.general.choice.links.1.0'), T('barvenkovo-salient')], [tx('turns.general.choice.links.2.0'), P('voznesensky')]],
            },
            after: tx('turns.general.after'),
            links: [[tx('turns.general.links.0.0'), T('rzhev')], [tx('turns.general.links.1.0'), T('stavka')], [tx('turns.general.links.2.0'), P('kirill-meretskov')]],
            battle: 'vyazma',
        },
        {
            id: 'blau', date: tx('turns.blau.date'), end: [1942, 7], phase: 3, title: tx('turns.blau.title'),
            scene: {
                picture: 'blau',
                lead: tx('turns.blau.scene.lead'),
            },
            mobilize: 11, commissars: 1, army: [['rifle', 8], ['guards', 2], ['tank', 1]],
            brief: [
                tx('turns.blau.brief.0'),
                tx('turns.blau.brief.1'),
            ],
            voices: [
                { by: 'ags', at: 'south', text: tx('turns.blau.voices.0.text') },
                { who: [tx('turns.blau.voices.1.who.0'), 'vasilevsky'], at: 'moscow', text: tx('turns.blau.voices.1.text') },
                { by: 'ags', who: [tx('turns.blau.voices.2.who.0'), 'erich-von-manstein'], at: 'caucasus', text: tx('turns.blau.voices.2.text') },
                { who: [tx('turns.blau.voices.3.who.0'), 'stalin'], at: 'moscow', text: tx('turns.blau.voices.3.text'), src: [tx('turns.blau.voices.3.src.0'), ST(23)] },
            ],
            threats: {
                southwest: { pressure: 4, foes: ['ags'], text: tx('turns.blau.threats.southwest.text'), who: [tx('turns.blau.threats.southwest.who.0'), 'hermann-hoth'] },
                south: { pressure: 5, foes: ['ags'], text: tx('turns.blau.threats.south.text'), who: [tx('turns.blau.threats.south.who.0'), 'friedrich-paulus'] },
                caucasus: { pressure: 3, foes: ['ags'], text: tx('turns.blau.threats.caucasus.text'), who: [tx('turns.blau.threats.caucasus.who.0'), 'erich-von-manstein'] },
            },
            cards: ['reserve', 'airarmy', 'lendlease', 'labour'],
            choice: {
                title: tx('turns.blau.choice.title'), who: [tx('turns.blau.choice.who.0'), 'timoshenko'],
                text: tx('turns.blau.choice.text'),
                talk: [
                    { who: [tx('turns.blau.choice.talk.0.who.0'), 'boris-shaposhnikov'], text: tx('turns.blau.choice.talk.0.text') },
                    { who: [tx('turns.blau.choice.talk.1.who.0'), 'timoshenko'], text: tx('turns.blau.choice.talk.1.text') },
                    { who: [tx('turns.blau.choice.talk.2.who.0'), 'stalin'], text: tx('turns.blau.choice.talk.2.text') },
                ],
                options: [
                    { id: 'attack', label: tx('turns.blau.choice.options.attack.label'), effect: tx('turns.blau.choice.options.attack.effect') },
                    { id: 'defend', label: tx('turns.blau.choice.options.defend.label'), manpower: 6, staff: -4, effect: tx('turns.blau.choice.options.defend.effect') },
                ],
                history: 'attack',
                after: tx('turns.blau.choice.after'),
                links: [[tx('turns.blau.choice.links.0.0'), T('second-battle-of-kharkov')], [tx('turns.blau.choice.links.1.0'), T('barvenkovo-salient')], [tx('turns.blau.choice.links.2.0'), T('case-blue-fall-blau')], [tx('turns.blau.choice.links.3.0'), P('timoshenko')]],
            },
            after: tx('turns.blau.after'),
            links: [[tx('turns.blau.links.0.0'), T('case-blue-fall-blau')], [tx('turns.blau.links.1.0'), D_('fuehrer-directive-41-1942')], [tx('turns.blau.links.2.0'), T('order-no-227')]],
            battle: 'kharkov',
        },
        {
            id: 'stalingrad', date: tx('turns.stalingrad.date'), end: [1942, 11], phase: 3, title: tx('turns.stalingrad.title'),
            scene: {
                picture: 'order227',
                lead: tx('turns.stalingrad.scene.lead'),
                witness: { who: [tx('turns.stalingrad.scene.witness.who.0'), 'stalin'], text: tx('turns.stalingrad.scene.witness.text'), src: [tx('turns.stalingrad.scene.witness.src.0'), D_('nko-order-227-1942') + '#order-227-1942'] },
            },
            mobilize: 12, commissars: 2, army: [['rifle', 8], ['guards', 3], ['tank', 1]], battle: 'stalingrad',
            brief: [
                tx('turns.stalingrad.brief.0'),
                tx('turns.stalingrad.brief.1'),
            ],
            voices: [
                { who: [tx('turns.stalingrad.voices.0.who.0'), 'chuikov'], at: 'south', text: tx('turns.stalingrad.voices.0.text'), src: [tx('turns.stalingrad.voices.0.src.0'), ML('memo/russian/chuykov/04')] },
                { by: 'ags', who: [tx('turns.stalingrad.voices.1.who.0'), 'adolf-hitler'], at: 'south', text: tx('turns.stalingrad.voices.1.text'), src: [tx('turns.stalingrad.voices.1.src.0'), 'https://brema.suub.uni-bremen.de/bremzeit/download/pdf/2265158'] },
                { by: 'aga', at: 'caucasus', text: tx('turns.stalingrad.voices.2.text') },
                { who: [tx('turns.stalingrad.voices.3.who.0'), 'vasilevsky'], at: 'moscow', text: tx('turns.stalingrad.voices.3.text'), src: [tx('turns.stalingrad.voices.3.src.0'), ML('memo/russian/vasilevsky/15')] },
            ],
            threats: {
                south: { pressure: 6, foes: ['ags'], text: tx('turns.stalingrad.threats.south.text'), who: [tx('turns.stalingrad.threats.south.who.0'), 'friedrich-paulus'] },
                caucasus: { pressure: 4, foes: ['aga'], text: tx('turns.stalingrad.threats.caucasus.text'), who: [tx('turns.stalingrad.threats.caucasus.who.0'), 'beria'] },
                west: { pressure: 4, foes: ['agc'], text: tx('turns.stalingrad.threats.west.text'), who: [tx('turns.stalingrad.threats.west.who.0'), 'walter-model'] },
            },
            cards: ['reserve', 'airarmy', 'lendlease', 'labour'],
            incident: {
                id: 'order227', title: tx('turns.stalingrad.incident.title'), who: [tx('turns.stalingrad.incident.who.0'), 'stalin'],
                text: tx('turns.stalingrad.incident.text'),
                talk: [
                    { who: [tx('turns.stalingrad.incident.talk.0.who.0'), 'stalin'], text: tx('turns.stalingrad.incident.talk.0.text') },
                    { who: [tx('turns.stalingrad.incident.talk.1.who.0'), 'vasilevsky'], text: tx('turns.stalingrad.incident.talk.1.text') },
                ],
                options: [
                    { id: 'issue', label: tx('turns.stalingrad.incident.options.issue.label'), effect: tx('turns.stalingrad.incident.options.issue.effect') },
                    { id: 'withhold', label: tx('turns.stalingrad.incident.options.withhold.label'), manpower: 4, staff: 3, pressure: { south: 2, caucasus: 2 }, effect: tx('turns.stalingrad.incident.options.withhold.effect') },
                ],
                history: 'issue',
                after: tx('turns.stalingrad.incident.after'),
                links: [[tx('turns.stalingrad.incident.links.0.0'), T('order-no-227')], [tx('turns.stalingrad.incident.links.1.0'), T('blocking-detachments')], [tx('turns.stalingrad.incident.links.2.0'), D_('nko-order-227-1942')]],
            },
            choice: {
                title: tx('turns.stalingrad.choice.title'), who: [tx('turns.stalingrad.choice.who.0'), 'vasilevsky'],
                text: tx('turns.stalingrad.choice.text'),
                talk: [
                    { who: [tx('turns.stalingrad.choice.talk.0.who.0'), 'stalin'], text: tx('turns.stalingrad.choice.talk.0.text') },
                    { who: [tx('turns.stalingrad.choice.talk.1.who.0'), 'zhukov'], text: tx('turns.stalingrad.choice.talk.1.text') },
                    { who: [tx('turns.stalingrad.choice.talk.2.who.0'), 'vasilevsky'], text: tx('turns.stalingrad.choice.talk.2.text') },
                ],
                options: [
                    { id: 'hoard', label: tx('turns.stalingrad.choice.options.hoard.label'), flag: 'uranusReady', effect: tx('turns.stalingrad.choice.options.hoard.effect') },
                    { id: 'feed', label: tx('turns.stalingrad.choice.options.feed.label'), effect: tx('turns.stalingrad.choice.options.feed.effect') },
                ],
                history: 'hoard',
                after: tx('turns.stalingrad.choice.after'),
                links: [[tx('turns.stalingrad.choice.links.0.0'), T('operation-uranus')], [tx('turns.stalingrad.choice.links.1.0'), T('kotluban-operations')], [tx('turns.stalingrad.choice.links.2.0'), T('hugging-the-enemy')], [tx('turns.stalingrad.choice.links.3.0'), P('vasilevsky')]],
            },
            after: tx('turns.stalingrad.after'),
            links: [[tx('turns.stalingrad.links.0.0'), E('stalingrad')], [tx('turns.stalingrad.links.1.0'), T('hugging-the-enemy')], [tx('turns.stalingrad.links.2.0'), P('chuikov')], [tx('turns.stalingrad.links.3.0'), P('alexander-rodimtsev')]],
        },
        {
            id: 'uranus', date: tx('turns.uranus.date'), end: [1943, 3], phase: 4, title: tx('turns.uranus.title'),
            scene: {
                picture: 'uranus',
                lead: tx('turns.uranus.scene.lead'),
                witness: { who: [tx('turns.uranus.scene.witness.who.0'), 'stalin'], text: tx('turns.uranus.scene.witness.text'), src: [tx('turns.uranus.scene.witness.src.0'), ST(34)] },
            },
            mobilize: 13, commissars: 2, army: [['rifle', 7], ['guards', 3], ['shock', 1], ['tank', 2]], battle: 'uranus',
            brief: [
                tx('turns.uranus.brief.0'),
                tx('turns.uranus.brief.1'),
            ],
            voices: [
                { who: [tx('turns.uranus.voices.0.who.0'), 'vasilevsky'], at: 'south', text: tx('turns.uranus.voices.0.text'), src: [tx('turns.uranus.voices.0.src.0'), ML('memo/russian/vasilevsky/16')] },
                { by: 'ags', who: [tx('turns.uranus.voices.1.who.0'), 'friedrich-paulus'], at: 'south', text: tx('turns.uranus.voices.1.text') },
                { who: [tx('turns.uranus.voices.2.who.0'), 'stalin'], at: 'southwest', text: tx('turns.uranus.voices.2.text'), src: [tx('turns.uranus.voices.2.src.0'), ML('memo/russian/vasilevsky/16')] },
                { by: 'ags', who: [tx('turns.uranus.voices.3.who.0'), 'erich-von-manstein'], at: 'southwest', text: tx('turns.uranus.voices.3.text') },
            ],
            threats: {
                south: { pressure: 6, foes: ['romania', 'ags'], text: tx('turns.uranus.threats.south.text'), who: [tx('turns.uranus.threats.south.who.0'), 'friedrich-paulus'] },
                southwest: { pressure: 5, foes: ['ags'], text: tx('turns.uranus.threats.southwest.text'), who: [tx('turns.uranus.threats.southwest.who.0'), 'erich-von-manstein'] },
                caucasus: { pressure: 4, foes: ['aga'], text: tx('turns.uranus.threats.caucasus.text'), who: [tx('turns.uranus.threats.caucasus.who.0'), 'ivan-tyulenev'] },
            },
            cards: ['reserve', 'tankform', 'airarmy', 'lendlease', 'labour'],
            incident: {
                id: 'guards2', title: tx('turns.uranus.incident.title'), who: [tx('turns.uranus.incident.who.0'), 'konstantin-rokossovsky'],
                text: tx('turns.uranus.incident.text'),
                talk: [
                    { who: [tx('turns.uranus.incident.talk.0.who.0'), 'konstantin-rokossovsky'], text: tx('turns.uranus.incident.talk.0.text') },
                    { who: [tx('turns.uranus.incident.talk.1.who.0'), 'vasilevsky'], text: tx('turns.uranus.incident.talk.1.text') },
                ],
                options: [
                    { id: 'block', label: tx('turns.uranus.incident.options.block.label'), effect: tx('turns.uranus.incident.options.block.effect') },
                    { id: 'ring', label: tx('turns.uranus.incident.options.ring.label'), manpower: 3, pressure: { south: 3 }, effect: tx('turns.uranus.incident.options.ring.effect') },
                ],
                history: 'block',
                after: tx('turns.uranus.incident.after'),
                links: [[tx('turns.uranus.incident.links.0.0'), T('operation-ring')], [tx('turns.uranus.incident.links.1.0'), P('malinovsky')], [tx('turns.uranus.incident.links.2.0'), D_('nko-order-227-1942') + '#paulus-ultimatum-1943']],
            },
            choice: {
                title: tx('turns.uranus.choice.title'), who: [tx('turns.uranus.choice.who.0'), 'nikolai-vatutin'],
                text: tx('turns.uranus.choice.text'),
                talk: [
                    { who: [tx('turns.uranus.choice.talk.0.who.0'), 'nikolai-vatutin'], text: tx('turns.uranus.choice.talk.0.text') },
                    { who: [tx('turns.uranus.choice.talk.1.who.0'), 'konstantin-rokossovsky'], text: tx('turns.uranus.choice.talk.1.text') },
                ],
                options: [
                    { id: 'pursue', label: tx('turns.uranus.choice.options.pursue.label'), effect: tx('turns.uranus.choice.options.pursue.effect') },
                    { id: 'halt', label: tx('turns.uranus.choice.options.halt.label'), flag: 'haltedDonets', manpower: 4, effect: tx('turns.uranus.choice.options.halt.effect') },
                ],
                history: 'pursue',
                after: tx('turns.uranus.choice.after'),
                links: [[tx('turns.uranus.choice.links.0.0'), T('operation-uranus')], [tx('turns.uranus.choice.links.1.0'), P('erich-von-manstein')], [tx('turns.uranus.choice.links.2.0'), P('nikolai-vatutin')]],
            },
            after: tx('turns.uranus.after'),
            links: [[tx('turns.uranus.links.0.0'), E('stalingrad')], [tx('turns.uranus.links.1.0'), T('operation-uranus')], [tx('turns.uranus.links.2.0'), T('operation-ring')], [tx('turns.uranus.links.3.0'), P('friedrich-paulus')]],
        },
        {
            id: 'kursk', date: tx('turns.kursk.date'), end: [1943, 8], phase: 4, title: tx('turns.kursk.title'),
            scene: {
                picture: 'kursk',
                lead: tx('turns.kursk.scene.lead'),
            },
            mobilize: 13, commissars: 2, army: [['rifle', 7], ['guards', 4], ['tank', 2]], battle: 'kursk',
            brief: [
                tx('turns.kursk.brief.0'),
                tx('turns.kursk.brief.1'),
            ],
            voices: [
                { who: [tx('turns.kursk.voices.0.who.0'), 'zhukov'], at: 'moscow', text: tx('turns.kursk.voices.0.text'), src: [tx('turns.kursk.voices.0.src.0'), ML('memo/russian/vasilevsky/18')] },
                { by: 'ags', who: [tx('turns.kursk.voices.1.who.0'), 'adolf-hitler'], at: 'southwest', text: tx('turns.kursk.voices.1.text'), src: [tx('turns.kursk.voices.1.src.0'), 'https://www.tt.com/artikel/14537837/hitlers-letzte-offensive-im-osten'] },
                { who: [tx('turns.kursk.voices.2.who.0'), 'nikolai-vatutin'], at: 'southwest', text: tx('turns.kursk.voices.2.text'), src: [tx('turns.kursk.voices.2.src.0'), ML('memo/russian/vasilevsky/18')] },
                { by: 'agc', who: [tx('turns.kursk.voices.3.who.0'), 'walter-model'], at: 'west', text: tx('turns.kursk.voices.3.text') },
            ],
            threats: {
                southwest: { pressure: 6, foes: ['ags'], text: tx('turns.kursk.threats.southwest.text'), who: [tx('turns.kursk.threats.southwest.who.0'), 'hermann-hoth'] },
                west: { pressure: 6, foes: ['agc'], text: tx('turns.kursk.threats.west.text'), who: [tx('turns.kursk.threats.west.who.0'), 'walter-model'] },
                south: { pressure: 4, foes: ['ags'], text: tx('turns.kursk.threats.south.text'), who: [tx('turns.kursk.threats.south.who.0'), 'fyodor-tolbukhin'] },
            },
            cards: ['reserve', 'tankform', 'tankarmy', 'airarmy', 'lendlease', 'partisans'],
            choice: {
                title: tx('turns.kursk.choice.title'), who: [tx('turns.kursk.choice.who.0'), 'nikolai-vatutin'],
                text: tx('turns.kursk.choice.text'),
                talk: [
                    { who: [tx('turns.kursk.choice.talk.0.who.0'), 'nikolai-vatutin'], text: tx('turns.kursk.choice.talk.0.text') },
                    { who: [tx('turns.kursk.choice.talk.1.who.0'), 'zhukov'], text: tx('turns.kursk.choice.talk.1.text') },
                    { who: [tx('turns.kursk.choice.talk.2.who.0'), 'stalin'], text: tx('turns.kursk.choice.talk.2.text') },
                ],
                options: [
                    { id: 'defend', label: tx('turns.kursk.choice.options.defend.label'), effect: tx('turns.kursk.choice.options.defend.effect') },
                    { id: 'preempt', label: tx('turns.kursk.choice.options.preempt.label'), staff: 2, manpower: -5, pressure: { southwest: 4 }, effect: tx('turns.kursk.choice.options.preempt.effect') },
                ],
                history: 'defend',
                after: tx('turns.kursk.choice.after'),
                links: [[tx('turns.kursk.choice.links.0.0'), T('operation-citadel')], [tx('turns.kursk.choice.links.1.0'), T('battle-of-prokhorovka')], [tx('turns.kursk.choice.links.2.0'), E('battle-of-kursk')], [tx('turns.kursk.choice.links.3.0'), P('nikolai-vatutin')]],
            },
            after: tx('turns.kursk.after'),
            links: [[tx('turns.kursk.links.0.0'), E('battle-of-kursk')], [tx('turns.kursk.links.1.0'), T('operation-citadel')], [tx('turns.kursk.links.2.0'), T('operation-concert')], [tx('turns.kursk.links.3.0'), P('pavel-rotmistrov')]],
            prelude: 'kuban',
        },
        {
            id: 'dnieper', date: tx('turns.dnieper.date'), end: [1943, 12], phase: 5, title: tx('turns.dnieper.title'),
            scene: {
                picture: 'dnieper',
                lead: tx('turns.dnieper.scene.lead'),
                witness: { as: tx('turns.dnieper.scene.witness.as'), text: tx('turns.dnieper.scene.witness.text'), src: [tx('turns.dnieper.scene.witness.src.0'), 'https://ru.wikisource.org/wiki/%D0%A1%D0%B1%D0%BE%D1%80%D0%BD%D0%B8%D0%BA_%D0%B1%D0%BE%D0%B5%D0%B2%D1%8B%D1%85_%D0%B4%D0%BE%D0%BA%D1%83%D0%BC%D0%B5%D0%BD%D1%82%D0%BE%D0%B2/05/09'] },
            },
            mobilize: 14, commissars: 2, army: [['rifle', 7], ['guards', 4], ['tank', 3]], battle: 'kiev',
            brief: [
                tx('turns.dnieper.brief.0'),
                tx('turns.dnieper.brief.1'),
            ],
            voices: [
                { who: [tx('turns.dnieper.voices.0.who.0'), 'nikolai-vatutin'], at: 'southwest', text: tx('turns.dnieper.voices.0.text') },
                { by: 'ags', who: [tx('turns.dnieper.voices.1.who.0'), 'erich-von-manstein'], at: 'southwest', text: tx('turns.dnieper.voices.1.text') },
                { who: [tx('turns.dnieper.voices.2.who.0'), 'ivan-konev'], at: 'south', text: tx('turns.dnieper.voices.2.text') },
                { by: 'agc', at: 'west', text: tx('turns.dnieper.voices.3.text') },
            ],
            threats: {
                southwest: { pressure: 9, foes: ['ags'], text: tx('turns.dnieper.threats.southwest.text'), who: [tx('turns.dnieper.threats.southwest.who.0'), 'erich-von-manstein'] },
                west: { pressure: 9, foes: ['agc'], text: tx('turns.dnieper.threats.west.text'), who: [tx('turns.dnieper.threats.west.who.0'), 'vasily-sokolovsky'] },
                south: { pressure: 7, foes: ['ags'], text: tx('turns.dnieper.threats.south.text'), who: [tx('turns.dnieper.threats.south.who.0'), 'fyodor-tolbukhin'] },
            },
            cards: ['reserve', 'tankform', 'tankarmy', 'airarmy', 'lendlease', 'partisans', 'pause'],
            choice: {
                title: tx('turns.dnieper.choice.title'), who: [tx('turns.dnieper.choice.who.0'), 'ivan-konev'],
                text: tx('turns.dnieper.choice.text'),
                talk: [
                    { who: [tx('turns.dnieper.choice.talk.0.who.0'), 'ivan-konev'], text: tx('turns.dnieper.choice.talk.0.text') },
                    { who: [tx('turns.dnieper.choice.talk.1.who.0'), 'konstantin-rokossovsky'], text: tx('turns.dnieper.choice.talk.1.text') },
                ],
                options: [
                    { id: 'march', label: tx('turns.dnieper.choice.options.march.label'), effect: tx('turns.dnieper.choice.options.march.effect') },
                    { id: 'wait', label: tx('turns.dnieper.choice.options.wait.label'), manpower: 5, pressure: { southwest: 3, south: 3 }, effect: tx('turns.dnieper.choice.options.wait.effect') },
                ],
                history: 'march',
                after: tx('turns.dnieper.choice.after'),
                links: [[tx('turns.dnieper.choice.links.0.0'), T('hero-of-the-soviet-union')], [tx('turns.dnieper.choice.links.1.0'), P('pavel-rybalko')], [tx('turns.dnieper.choice.links.2.0'), P('ivan-konev')]],
            },
            after: tx('turns.dnieper.after'),
            links: [[tx('turns.dnieper.links.0.0'), T('tehran-conference')], [tx('turns.dnieper.links.1.0'), E('second-front-normandy')], [tx('turns.dnieper.links.2.0'), T('rail-war')]],
        },
        {
            id: 'korsun', date: tx('turns.korsun.date'), end: [1944, 5], phase: 6, title: tx('turns.korsun.title'),
            scene: {
                picture: 'leningrad',
                lead: tx('turns.korsun.scene.lead'),
                witness: { who: [tx('turns.korsun.scene.witness.who.0'), 'leonid-govorov'], text: tx('turns.korsun.scene.witness.text'), src: [tx('turns.korsun.scene.witness.src.0'), 'https://lenta.ru/articles/2024/01/27/leningrad1944/'] },
            },
            mobilize: 14, commissars: 2, army: [['rifle', 7], ['guards', 4], ['tank', 3]],
            brief: [
                tx('turns.korsun.brief.0'),
                tx('turns.korsun.brief.1'),
            ],
            voices: [
                { who: [tx('turns.korsun.voices.0.who.0'), 'leonid-govorov'], at: 'north', text: tx('turns.korsun.voices.0.text'), src: [tx('turns.korsun.voices.0.src.0'), 'https://lenta.ru/articles/2024/01/27/leningrad1944/'] },
                { by: 'agn', at: 'north', text: tx('turns.korsun.voices.1.text') },
                { who: [tx('turns.korsun.voices.2.who.0'), 'stalin'], at: 'southwest', text: tx('turns.korsun.voices.2.text'), src: [tx('turns.korsun.voices.2.src.0'), ML('memo/russian/konev/04')] },
                { by: 'aga', at: 'caucasus', text: tx('turns.korsun.voices.3.text') },
            ],
            threats: {
                north: { pressure: 6, foes: ['agn'], text: tx('turns.korsun.threats.north.text'), who: [tx('turns.korsun.threats.north.who.0'), 'leonid-govorov'] },
                southwest: { pressure: 5, foes: ['ags'], text: tx('turns.korsun.threats.southwest.text'), who: [tx('turns.korsun.threats.southwest.who.0'), 'erich-von-manstein'] },
                south: { pressure: 7, foes: ['ags', 'romania'], text: tx('turns.korsun.threats.south.text'), who: [tx('turns.korsun.threats.south.who.0'), 'malinovsky'] },
                caucasus: { pressure: 4, foes: ['aga'], text: tx('turns.korsun.threats.caucasus.text'), who: [tx('turns.korsun.threats.caucasus.who.0'), 'fyodor-tolbukhin'] },
            },
            cards: ['reserve', 'tankform', 'tankarmy', 'airarmy', 'lendlease', 'partisans', 'pause'],
            incident: {
                id: 'deportation', title: tx('turns.korsun.incident.title'), who: [tx('turns.korsun.incident.who.0'), 'beria'],
                text: tx('turns.korsun.incident.text'),
                talk: [
                    { who: [tx('turns.korsun.incident.talk.0.who.0'), 'beria'], text: tx('turns.korsun.incident.talk.0.text') },
                    { as: tx('turns.korsun.incident.talk.1.as'), text: tx('turns.korsun.incident.talk.1.text') },
                ],
                options: [
                    { id: 'deport', label: tx('turns.korsun.incident.options.deport.label'), effect: tx('turns.korsun.incident.options.deport.effect') },
                    { id: 'refuse', label: tx('turns.korsun.incident.options.refuse.label'), divisions: 1, staff: -4, effect: tx('turns.korsun.incident.options.refuse.effect') },
                ],
                history: 'deport',
                after: tx('turns.korsun.incident.after'),
                links: [[tx('turns.korsun.incident.links.0.0'), P('beria')], [tx('turns.korsun.incident.links.1.0'), T('gulag')]],
            },
            choice: {
                title: tx('turns.korsun.choice.title'), who: [tx('turns.korsun.choice.who.0'), 'aleksei-antonov'],
                text: tx('turns.korsun.choice.text'),
                talk: [
                    { who: [tx('turns.korsun.choice.talk.0.who.0'), 'aleksei-antonov'], text: tx('turns.korsun.choice.talk.0.text') },
                    { who: [tx('turns.korsun.choice.talk.1.who.0'), 'ivan-konev'], text: tx('turns.korsun.choice.talk.1.text') },
                ],
                options: [
                    { id: 'belarus', label: tx('turns.korsun.choice.options.belarus.label'), flag: 'belarus', effect: tx('turns.korsun.choice.options.belarus.effect') },
                    { id: 'ukraine', label: tx('turns.korsun.choice.options.ukraine.label'), flag: 'southMain', effect: tx('turns.korsun.choice.options.ukraine.effect') },
                ],
                history: 'belarus',
                after: tx('turns.korsun.choice.after'),
                links: [[tx('turns.korsun.choice.links.0.0'), T('operation-bagration')], [tx('turns.korsun.choice.links.1.0'), P('aleksei-antonov')]],
            },
            after: tx('turns.korsun.after'),
            links: [[tx('turns.korsun.links.0.0'), E('siege-of-leningrad')], [tx('turns.korsun.links.1.0'), T('road-of-life')], [tx('turns.korsun.links.2.0'), P('leonid-govorov')], [tx('turns.korsun.links.3.0'), P('nikolai-vatutin')]],
            battle: 'korsun',
        },
        {
            id: 'bagration', date: tx('turns.bagration.date'), end: [1944, 8], phase: 7, title: tx('turns.bagration.title'),
            scene: {
                picture: 'bagration',
                lead: tx('turns.bagration.scene.lead'),
            },
            mobilize: 15, commissars: 3, army: [['rifle', 7], ['guards', 4], ['tank', 3], ['polish', 1]], battle: 'bagration',
            brief: [
                tx('turns.bagration.brief.0'),
                tx('turns.bagration.brief.1'),
            ],
            voices: [
                { who: [tx('turns.bagration.voices.0.who.0'), 'konstantin-rokossovsky'], at: 'west', text: tx('turns.bagration.voices.0.text'), src: [tx('turns.bagration.voices.0.src.0'), ML('memo/russian/rokossovsky/18')] },
                { by: 'agc', at: 'west', text: tx('turns.bagration.voices.1.text') },
                { who: [tx('turns.bagration.voices.2.who.0'), 'ivan-konev'], at: 'southwest', text: tx('turns.bagration.voices.2.text') },
                { by: 'romania', who: [tx('turns.bagration.voices.3.who.0'), 'ion-antonescu'], at: 'south', text: tx('turns.bagration.voices.3.text') },
            ],
            threats: {
                west: { pressure: 10, foes: ['agc'], text: tx('turns.bagration.threats.west.text'), who: [tx('turns.bagration.threats.west.who.0'), 'walter-model'] },
                southwest: { pressure: 8, foes: ['ags'], text: tx('turns.bagration.threats.southwest.text'), who: [tx('turns.bagration.threats.southwest.who.0'), 'ivan-konev'] },
                south: { pressure: 6, foes: ['romania', 'ags'], text: tx('turns.bagration.threats.south.text'), who: [tx('turns.bagration.threats.south.who.0'), 'ion-antonescu'] },
            },
            cards: ['reserve', 'tankform', 'tankarmy', 'airarmy', 'lendlease', 'partisans', 'pause'],
            incident: {
                id: 'warsaw', title: tx('turns.bagration.incident.title'), who: [tx('turns.bagration.incident.who.0'), 'tadeusz-bor-komorowski'],
                text: tx('turns.bagration.incident.text'),
                talk: [
                    { who: [tx('turns.bagration.incident.talk.0.who.0'), 'konstantin-rokossovsky'], text: tx('turns.bagration.incident.talk.0.text') },
                    { who: [tx('turns.bagration.incident.talk.1.who.0'), 'winston-churchill'], text: tx('turns.bagration.incident.talk.1.text') },
                    { who: [tx('turns.bagration.incident.talk.2.who.0'), 'stalin'], text: tx('turns.bagration.incident.talk.2.text') },
                ],
                options: [
                    { id: 'halt', label: tx('turns.bagration.incident.options.halt.label'), effect: tx('turns.bagration.incident.options.halt.effect') },
                    { id: 'storm', label: tx('turns.bagration.incident.options.storm.label'), manpower: -6, strength: { west: 3 }, pressure: { south: 2 }, effect: tx('turns.bagration.incident.options.storm.effect') },
                ],
                history: 'halt',
                after: tx('turns.bagration.incident.after'),
                links: [[tx('turns.bagration.incident.links.0.0'), E('warsaw-uprising')], [tx('turns.bagration.incident.links.1.0'), D_('warsaw-uprising-soviet-documents-1944')], [tx('turns.bagration.incident.links.2.0'), T('lublin-committee')], [tx('turns.bagration.incident.links.3.0'), T('polish-government-in-exile')]],
            },
            choice: {
                title: tx('turns.bagration.choice.title'), who: [tx('turns.bagration.choice.who.0'), 'konstantin-rokossovsky'],
                text: tx('turns.bagration.choice.text'),
                talk: [
                    { who: [tx('turns.bagration.choice.talk.0.who.0'), 'konstantin-rokossovsky'], text: tx('turns.bagration.choice.talk.0.text') },
                    { who: [tx('turns.bagration.choice.talk.1.who.0'), 'stalin'], text: tx('turns.bagration.choice.talk.1.text') },
                ],
                options: [
                    { id: 'two', label: tx('turns.bagration.choice.options.two.label'), flag: 'twoBlows', effect: tx('turns.bagration.choice.options.two.effect') },
                    { id: 'one', label: tx('turns.bagration.choice.options.one.label'), effect: tx('turns.bagration.choice.options.one.effect') },
                ],
                history: 'two',
                after: tx('turns.bagration.choice.after'),
                links: [[tx('turns.bagration.choice.links.0.0'), T('operation-bagration')], [tx('turns.bagration.choice.links.1.0'), T('deep-operation')], [tx('turns.bagration.choice.links.2.0'), P('konstantin-rokossovsky')]],
            },
            after: tx('turns.bagration.after'),
            links: [[tx('turns.bagration.links.0.0'), T('operation-bagration')], [tx('turns.bagration.links.1.0'), E('warsaw-uprising')], [tx('turns.bagration.links.2.0'), E('romania-1944-1948')], [tx('turns.bagration.links.3.0'), T('curzon-line')]],
        },
        {
            id: 'vistula', date: tx('turns.vistula.date'), end: [1945, 1], phase: 8, title: tx('turns.vistula.title'),
            scene: {
                picture: 'vistula-oder',
                lead: tx('turns.vistula.scene.lead'),
            },
            mobilize: 15, commissars: 3, army: [['rifle', 7], ['guards', 4], ['tank', 3], ['polish', 1]],
            brief: [
                tx('turns.vistula.brief.0'),
                tx('turns.vistula.brief.1'),
            ],
            voices: [
                { who: [tx('turns.vistula.voices.0.who.0'), 'malinovsky'], at: 'south', text: tx('turns.vistula.voices.0.text') },
                { by: 'hungary', who: [tx('turns.vistula.voices.1.who.0'), 'adolf-hitler'], at: 'south', text: tx('turns.vistula.voices.1.text') },
                { who: [tx('turns.vistula.voices.2.who.0'), 'lev-mekhlis'], at: 'south', text: tx('turns.vistula.voices.2.text'), src: [tx('turns.vistula.voices.2.src.0'), ML('memo/russian/shtemenko/24')] },
                { by: 'agn', at: 'north', text: tx('turns.vistula.voices.3.text') },
            ],
            threats: {
                west: { pressure: 9, foes: ['agc'], text: tx('turns.vistula.threats.west.text'), who: [tx('turns.vistula.threats.west.who.0'), 'zhukov'] },
                south: { pressure: 8, foes: ['hungary'], text: tx('turns.vistula.threats.south.text'), who: [tx('turns.vistula.threats.south.who.0'), 'malinovsky'] },
                north: { pressure: 6, foes: ['agn'], text: tx('turns.vistula.threats.north.text'), who: [tx('turns.vistula.threats.north.who.0'), 'ivan-bagramyan'] },
            },
            cards: ['reserve', 'tankform', 'tankarmy', 'airarmy', 'lendlease', 'pause'],
            choice: {
                title: tx('turns.vistula.choice.title'), who: [tx('turns.vistula.choice.who.0'), 'stalin'],
                text: tx('turns.vistula.choice.text'),
                talk: [
                    { who: [tx('turns.vistula.choice.talk.0.who.0'), 'stalin'], text: tx('turns.vistula.choice.talk.0.text') },
                    { who: [tx('turns.vistula.choice.talk.1.who.0'), 'malinovsky'], text: tx('turns.vistula.choice.talk.1.text') },
                ],
                options: [
                    { id: 'now', label: tx('turns.vistula.choice.options.now.label'), effect: tx('turns.vistula.choice.options.now.effect') },
                    { id: 'five', label: tx('turns.vistula.choice.options.five.label'), staff: -3, manpower: 4, effect: tx('turns.vistula.choice.options.five.effect') },
                ],
                history: 'now',
                after: tx('turns.vistula.choice.after'),
                links: [[tx('turns.vistula.choice.links.0.0'), E('hungary-1944-1945')], [tx('turns.vistula.choice.links.1.0'), T('percentages-agreement')], [tx('turns.vistula.choice.links.2.0'), P('malinovsky')]],
            },
            after: tx('turns.vistula.after'),
            links: [[tx('turns.vistula.links.0.0'), E('hungary-1944-1945')], [tx('turns.vistula.links.1.0'), E('poland-1944-1948')], [tx('turns.vistula.links.2.0'), E('yalta-potsdam')]],
            battle: 'budapest',
        },
        {
            id: 'berlin', date: tx('turns.berlin.date'), end: [1945, 5], phase: 9, title: tx('turns.berlin.title'),
            scene: {
                picture: 'berlin',
                lead: tx('turns.berlin.scene.lead'),
                witness: { as: tx('turns.berlin.scene.witness.as'), text: tx('turns.berlin.scene.witness.text'), src: [tx('turns.berlin.scene.witness.src.0'), ML('memo/russian/chuykov2/05')] },
            },
            mobilize: 15, commissars: 3, army: [['rifle', 6], ['guards', 5], ['tank', 3], ['polish', 1]], battle: 'berlin',
            brief: [
                tx('turns.berlin.brief.0'),
                tx('turns.berlin.brief.1'),
            ],
            voices: [
                { who: [tx('turns.berlin.voices.0.who.0'), 'zhukov'], at: 'west', text: tx('turns.berlin.voices.0.text') },
                { by: 'agc', who: [tx('turns.berlin.voices.1.who.0'), 'gotthard-heinrici'], at: 'west', text: tx('turns.berlin.voices.1.text') },
                { who: [tx('turns.berlin.voices.2.who.0'), 'ivan-konev'], at: 'west', text: tx('turns.berlin.voices.2.text') },
                { who: [tx('turns.berlin.voices.3.who.0'), 'stalin'], at: 'moscow', text: tx('turns.berlin.voices.3.text'), src: [tx('turns.berlin.voices.3.src.0'), ML('memo/russian/shtemenko/14')] },
            ],
            threats: {
                west: { pressure: 11, foes: ['agc'], text: tx('turns.berlin.threats.west.text'), who: [tx('turns.berlin.threats.west.who.0'), 'gotthard-heinrici'] },
                south: { pressure: 9, foes: ['hungary'], text: tx('turns.berlin.threats.south.text'), who: [tx('turns.berlin.threats.south.who.0'), 'fyodor-tolbukhin'] },
                north: { pressure: 7, foes: ['agn'], text: tx('turns.berlin.threats.north.text'), who: [tx('turns.berlin.threats.north.who.0'), 'vasilevsky'] },
            },
            cards: ['reserve', 'tankform', 'tankarmy', 'airarmy', 'lendlease', 'pause'],
            choice: {
                title: tx('turns.berlin.choice.title'), who: [tx('turns.berlin.choice.who.0'), 'chuikov'],
                text: tx('turns.berlin.choice.text'),
                talk: [
                    { who: [tx('turns.berlin.choice.talk.0.who.0'), 'chuikov'], text: tx('turns.berlin.choice.talk.0.text') },
                    { who: [tx('turns.berlin.choice.talk.1.who.0'), 'zhukov'], text: tx('turns.berlin.choice.talk.1.text') },
                ],
                options: [
                    { id: 'flank', label: tx('turns.berlin.choice.options.flank.label'), effect: tx('turns.berlin.choice.options.flank.effect') },
                    { id: 'dash', label: tx('turns.berlin.choice.options.dash.label'), manpower: 5, effect: tx('turns.berlin.choice.options.dash.effect') },
                ],
                history: 'flank',
                after: tx('turns.berlin.choice.after'),
                links: [[tx('turns.berlin.choice.links.0.0'), E('battle-of-berlin')], [tx('turns.berlin.choice.links.1.0'), E('yalta-potsdam')], [tx('turns.berlin.choice.links.2.0'), P('chuikov')]],
            },
            after: tx('turns.berlin.after'),
            links: [[tx('turns.berlin.links.0.0'), E('battle-of-berlin')], [tx('turns.berlin.links.1.0'), T('volkssturm')], [tx('turns.berlin.links.2.0'), T('fuhrerbunker')], [tx('turns.berlin.links.3.0'), T('unconditional-surrender')]],
        },
    ];

    // ── Battles ──
    // Boards run north (row 0) to south; the Red Army is the player (red),
    // the Wehrmacht and its allies the enemy (axis). Every board has
    // supply (battle.js): a unit that cannot trace open ground back to its
    // side's source is cut off, and prisoners leave the board.
    // Words that several boards share. A named commander's feat is his own:
    // each has a rule drawn from what he did (dev_docs/great-patriotic-war-game.md,
    // 「인물의 한 수」), written on his unit's feat with his own voice. The
    // enemy's named men and the Red air force's aces (battle.js 「Gifts and
    // aces」): a gift is the enemy's answer to a feat, always at work, or once
    // when its stated condition holds; no chance in it. Each is a man who was
    // at that battle, doing that.
    const HQ_RESTS = tx('HQ_RESTS');
    const AMBUSH = tx('AMBUSH');
    const DRIVE = tx('DRIVE') + HQ_RESTS;
    const RICHTHOFEN = { id: 'richthofen', name: tx('RICHTHOFEN.name'), kind: 'pick', who: [tx('RICHTHOFEN.who.0'), 'wolfram-von-richthofen'],
        text: tx('RICHTHOFEN.text'),
        history: tx('RICHTHOFEN.history') };
    const SIDES = { player: 'red', enemy: 'axis' };
    // The arms of this war and their sorts (battle.js KINDS, a board's kinds): a unit's name on the
    // screen (ui.kinds) tells how far it moves and shoots, so no unit says either itself
    // (2026-12-05, the owner: numbers set unit by unit cannot be read off the board).
    const ARMS = {
        inf: { mv: 3 }, hq: { as: 'inf', mv: 2 }, garrison: { as: 'inf', mv: 2 }, motor: { as: 'inf', mv: 4 }, ski: { as: 'inf', mv: 4 },
        // By 1941 the cavalry corps rode to the fight and fought on foot: an arm apart from the civil war's sabres.
        dragoon: { as: 'cav', mv: 5, skirmish: true, flank: 2 },
        tank: { mv: 4 }, heavy: { as: 'tank', mv: 3 }, at: { mv: 2 },
        art: { mv: 2, range: 2 }, heavyart: { as: 'art', mv: 2, range: 3 }, rocket: { as: 'art', mv: 2, range: 3 },
        longart: { as: 'art', mv: 1, range: 5 }, turret: { as: 'art', mv: 0, range: 3 },
    };

    // Yelnya, 30 August–8 September 1941: the first ground won back. The
    // salient juts east; its neck and the Germans' supply lie west.
    const yelnya = {
        id: 'yelnya', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'west', final: false, prisoners: true,
        scene: { picture: 'yelnya', witness: { as: tx('yelnya.scene.witness.as'), text: tx('yelnya.scene.witness.text'), src: [tx('yelnya.scene.witness.src.0'), ML('docs/da/nko_1941-1942/04')] } },
        title: tx('yelnya.title'), date: tx('yelnya.date'),
        settle: tx('yelnya.settle'), board: tx('yelnya.board'), enemyName: tx('yelnya.enemyName'),
        legend: [['steppe', tx('yelnya.legend.0.1')], ['forest', tx('yelnya.legend.1.1')], ['trench', tx('yelnya.legend.2.1')], ['town', tx('yelnya.legend.3.1')]],
        reward: { quick: 4, quickBy: 3, lostBy: -4 },
        supply: { player: [[2, 9], [0, 9], [5, 9]], enemy: [[2, 0]] },
        map: [
            '..f.......',
            '...tt.....',
            '....Et....',
            '...tt.....',
            '.f........',
            '..........',
        ],
        voices: [
            { when: 'start', unit: ['yhq', 'y100'], who: [tx('yelnya.voices.start.who.0'), 'zhukov'], text: tx('yelnya.voices.start.text') },
            { when: 'start', unit: 'g78', by: 'agc', text: tx('yelnya.voices.start.text#2') },
            { when: 'cut', unit: ['y100', 'y303', 'y107', 'y106'], face: 'red-soldier-41', text: tx('yelnya.voices.cut.text') },
            { when: 'feat:first-salvo', unit: 'yrs', face: 'red-soldier-41', text: tx('yelnya.voices.feat_first-salvo.text') },
            { when: 'surrender', unit: ['y100', 'y303', 'y19'], face: 'red-soldier-41', text: tx('yelnya.voices.surrender.text') },
            { when: 'goal', unit: ['y100', 'y19', 'y303', 'y107'], face: 'red-soldier-41', text: tx('yelnya.voices.goal.text') },
            { when: 'feat:night-attack', unit: 'yhq', who: [tx('yelnya.voices.feat_night-attack.who.0'), 'zhukov'], text: tx('yelnya.voices.feat_night-attack.text') },
        ],
        goals: [{ at: [2, 4], name: tx('yelnya.goals.0.name') }],
        towns: [[tx('yelnya.towns.0.0'), 2, 4]],
        places: [[tx('yelnya.places.0.0'), 0, 0.2], [tx('yelnya.places.1.0'), 5, 8.4]],
        areas: [
            { name: tx('yelnya.areas.0.name'), tiles: [[1, 3], [1, 4], [2, 3], [2, 4], [2, 5], [3, 3], [3, 4]] },
            { name: tx('yelnya.areas.1.name'), tiles: [[2, 1], [2, 2]] },
        ],
        turnLimit: 7,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('yelnya.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('yelnya.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            t: { name: tx('yelnya.terrain.t.name'), cost: 2, def: 2, fort: 'salient', cls: 'trench' },
            E: { name: tx('yelnya.terrain.E.name'), cost: 1, def: 1, cls: 'town' },
        },
        units: [
            { id: 'y100', tag: '100', side: 'red', name: tx('yelnya.units.y100.name'), sub: tx('yelnya.units.y100.sub'), kind: 'inf', at: [0, 3], hp: 10, atk: 5, def: 3, lead: true, look: 'pilotka' },
            { id: 'y107', tag: '107', side: 'red', name: tx('yelnya.units.y107.name'), sub: tx('yelnya.units.y107.sub'), kind: 'inf', at: [0, 5], hp: 10, atk: 5, def: 3 },
            { id: 'y102', tag: tx('yelnya.units.y102.tag'), side: 'red', name: tx('yelnya.units.y102.name'), sub: tx('yelnya.units.y102.sub'), kind: 'tank', at: [0, 1], hp: 6, atk: 5, def: 2, need: 3 },
            { id: 'y303', tag: '303', side: 'red', name: tx('yelnya.units.y303.name'), sub: tx('yelnya.units.y303.sub'), kind: 'inf', at: [5, 3], hp: 10, atk: 5, def: 3 },
            { id: 'y106', tag: '106', side: 'red', name: tx('yelnya.units.y106.name'), sub: tx('yelnya.units.y106.sub'), kind: 'inf', at: [5, 5], hp: 9, atk: 5, def: 3 },
            { id: 'y19', tag: '19', side: 'red', name: tx('yelnya.units.y19.name'), sub: tx('yelnya.units.y19.sub'), kind: 'inf', at: [2, 8], hp: 10, atk: 4, def: 3 },
            { id: 'yart', tag: tx('yelnya.units.yart.tag'), side: 'red', name: tx('yelnya.units.yart.name'), kind: 'art', at: [1, 8], hp: 7, atk: 5, def: 1 },
            { id: 'yrs', tag: tx('yelnya.units.yrs.tag'), pic: 'rocket', side: 'red', name: tx('yelnya.units.yrs.name'), sub: tx('yelnya.units.yrs.sub'), kind: 'rocket', at: [3, 8], hp: 5, atk: 5, def: 1,
                feat: { id: 'first-salvo', name: tx('yelnya.units.yrs.feat.name'), kind: 'barrage', plus: 2, text: tx('yelnya.units.yrs.feat.text'), history: tx('yelnya.units.yrs.feat.history') } },
            { id: 'y309', tag: tx('yelnya.units.y309.tag'), side: 'red', name: tx('yelnya.units.y309.name'), sub: tx('yelnya.units.y309.sub'), kind: 'inf', at: [4, 8], hp: 10, atk: 5, def: 3, card: 'reserve' },
            { id: 'yhq', tag: tx('yelnya.units.yhq.tag'), pic: 'hq', side: 'red', name: tx('yelnya.units.yhq.name'), sub: tx('yelnya.units.yhq.sub'), kind: 'hq', at: [2, 9], hp: 6, atk: 3, def: 3, person: [tx('yelnya.units.yhq.person.0'), 'zhukov'],
                feat: { id: 'night-attack', name: tx('yelnya.units.yhq.feat.name'), kind: 'drive', plus: 2, text: DRIVE, history: tx('yelnya.units.yhq.feat.history'), cost: 1 } },
            { id: 'g15', tag: '15', side: 'axis', name: tx('yelnya.units.g15.name'), sub: tx('yelnya.units.g15.sub'), kind: 'inf', at: [1, 3], hp: 12, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'g268', tag: '268', side: 'axis', name: tx('yelnya.units.g268.name'), sub: tx('yelnya.units.g268.sub'), kind: 'inf', at: [1, 4], hp: 12, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'g292', tag: '292', side: 'axis', name: tx('yelnya.units.g292.name'), sub: tx('yelnya.units.g292.sub'), kind: 'inf', at: [2, 5], hp: 12, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'g78', tag: '78', side: 'axis', name: tx('yelnya.units.g78.name'), sub: tx('yelnya.units.g78.sub'), kind: 'inf', at: [2, 4], hp: 12, atk: 6, def: 3, role: 'field', reach: 0 },
            { id: 'g137', tag: '137', side: 'axis', name: tx('yelnya.units.g137.name'), sub: tx('yelnya.units.g137.sub'), kind: 'inf', at: [3, 4], hp: 12, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'g263', tag: '7', side: 'axis', name: tx('yelnya.units.g263.name'), sub: tx('yelnya.units.g263.sub'), kind: 'inf', at: [3, 3], hp: 12, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'gres', tag: tx('yelnya.units.gres.tag'), side: 'axis', name: tx('yelnya.units.gres.name'), sub: tx('yelnya.units.gres.sub'), kind: 'inf', at: [2, 2], hp: 10, atk: 6, def: 2, role: 'field', reach: 3 },
        ],
        summary: tx('yelnya.summary'),
        lesson: {
            supply: tx('yelnya.lesson.supply'),
            close: tx('yelnya.lesson.close'),
            closed: tx('yelnya.lesson.closed'),
        },
        brief: [
            tx('yelnya.brief.0'),
            tx('yelnya.brief.1'),
        ],
        mission: {
            result: [
                [tx('yelnya.mission.result.0.0'), tx('yelnya.mission.result.0.1')],
                [tx('yelnya.mission.result.1.0'), tx('yelnya.mission.result.1.1')],
            ],
            board: [
                [tx('yelnya.mission.board.0.0'), tx('yelnya.mission.board.0.1')],
                [tx('yelnya.mission.board.1.0'), tx('yelnya.mission.board.1.1')],
            ],
            plan: [
                ['', [tx('yelnya.mission.plan.0.1.0'), tx('yelnya.mission.plan.0.1.1'), tx('yelnya.mission.plan.0.1.2'), tx('yelnya.mission.plan.0.1.3')]],
            ],
        },
        history: tx('yelnya.history'),
    };

    // Moscow, late November–December 1941: the Volokolamsk highway held,
    // then the reserves' counterstroke north of the city. West (the
    // Germans) is left, Moscow the right edge.
    const moscowBattle = {
        id: 'moscow', sides: SIDES, kinds: ARMS, front: 'west', final: false, outlast: true, prisoners: true,
        scene: { picture: 'moscow-counter' },
        title: tx('moscowBattle.title'), date: tx('moscowBattle.date'),
        settle: tx('moscowBattle.settle'), board: tx('moscowBattle.board'), enemyName: tx('moscowBattle.enemyName'),
        pushNote: tx('moscowBattle.pushNote'),
        huntNote: tx('moscowBattle.huntNote'),
        legend: [['snow', tx('moscowBattle.legend.0.1')], ['forest', tx('moscowBattle.legend.1.1')], ['town', tx('moscowBattle.legend.2.1')]],
        reward: { quick: 7, quickBy: 3, lostBy: -6, carry: { pressure: -2 } },
        // The frost of early December (−25° to −35°) from the turn of the
        // counterstroke: the Germans' guns and engines seize up.
        weatherCalm: tx('moscowBattle.weatherCalm'), weather: [{ from: 4, name: tx('moscowBattle.weather.0.name'), note: tx('moscowBattle.weather.0.note'), numb: { side: 'axis', atk: 1 }, tiles: {} }],
        supply: { player: [[3, 10], [0, 10], [6, 10]], enemy: [[3, 0], [0, 0]] },
        map: [
            'f..K....f..',
            '..f...S....',
            '....f......',
            'V....I..R.H',
            '...f...f...',
            '.f....D....',
            '....f......',
        ],
        voices: [
            { when: 'start', unit: ['m8g', 'mhq'], who: [tx('moscowBattle.voices.start.who.0'), 'konstantin-rokossovsky'], text: tx('moscowBattle.voices.start.text') },
            { when: 'start', unit: ['p7', 'p2'], by: 'agc', text: tx('moscowBattle.voices.start.text#2') },
            { when: 'start', unit: 'mkt', who: [tx('moscowBattle.voices.start.who.0#2'), 'mikhail-katukov'], text: tx('moscowBattle.voices.start.text#3') },
            { when: 'turn:4', unit: ['m1s', 'm20', 'm1b', 'mhq'], who: [tx('moscowBattle.voices.turn_4.who.0'), 'zhukov'], text: tx('moscowBattle.voices.turn_4.text') },
            { when: 'turn:4', unit: ['p7', 'p2', 'i35'], by: 'agc', text: tx('moscowBattle.voices.turn_4.text#2') },
            { when: 'cut', unit: ['m1s', 'm20', 'm8g'], face: 'red-soldier-41', text: tx('moscowBattle.voices.cut.text') },
            { when: 'goal', unit: ['m1s', 'm20', 'm1b', 'mdv'], face: 'red-soldier-41', text: tx('moscowBattle.voices.goal.text') },
            { when: 'feat:ambush', unit: 'mkt', who: [tx('moscowBattle.voices.feat_ambush.who.0'), 'mikhail-katukov'], text: tx('moscowBattle.voices.feat_ambush.text') },
        ],
        goals: [{ at: [0, 3], name: tx('moscowBattle.goals.0.name') }],
        protect: { at: [3, 10], name: tx('moscowBattle.protect.name') },
        towns: [[tx('moscowBattle.towns.0.0'), 0, 3], [tx('moscowBattle.towns.1.0'), 3, 10]],
        places: [[tx('moscowBattle.places.0.0'), 1, 6], [tx('moscowBattle.places.1.0'), 3, 0], [tx('moscowBattle.places.2.0'), 3, 5], [tx('moscowBattle.places.3.0'), 3, 8], [tx('moscowBattle.places.4.0'), 5, 6], [tx('moscowBattle.places.5.0'), 2, 9.9], [tx('moscowBattle.places.6.0'), 4, 2]],
        turnLimit: 8,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('moscowBattle.terrain.dot.name'), cost: 1, def: 0, cls: 'snow' },
            f: { name: tx('moscowBattle.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            K: { name: tx('moscowBattle.terrain.K.name'), cost: 1, def: 1, cls: 'town' },
            S: { name: tx('moscowBattle.terrain.S.name'), cost: 1, def: 1, cls: 'town' },
            V: { name: tx('moscowBattle.terrain.V.name'), cost: 1, def: 1, cls: 'town' },
            I: { name: tx('moscowBattle.terrain.I.name'), cost: 1, def: 1, cls: 'town' },
            R: { name: tx('moscowBattle.terrain.R.name'), cost: 1, def: 1, cls: 'town' },
            D: { name: tx('moscowBattle.terrain.D.name'), cost: 1, def: 1, cls: 'town' },
            H: { name: tx('moscowBattle.terrain.H.name'), cost: 1, def: 1, cls: 'town' },
        },
        units: [
            { id: 'm8g', tag: tx('moscowBattle.units.m8g.tag'), side: 'red', name: tx('moscowBattle.units.m8g.name'), sub: tx('moscowBattle.units.m8g.sub'), kind: 'inf', at: [3, 6], hp: 10, atk: 5, def: 3, lead: true, look: 'ushanka',
                feat: { id: 'stand-fast', name: tx('moscowBattle.units.m8g.feat.name'), kind: 'brace', def: 3, text: tx('moscowBattle.units.m8g.feat.text'), history: tx('moscowBattle.units.m8g.feat.history') } },
            { id: 'mkt', tag: tx('moscowBattle.units.mkt.tag'), side: 'red', name: tx('moscowBattle.units.mkt.name'), sub: tx('moscowBattle.units.mkt.sub'), kind: 'tank', at: [2, 6], hp: 8, atk: 6, def: 3, person: [tx('moscowBattle.units.mkt.person.0'), 'mikhail-katukov'],
                feat: { id: 'ambush', name: tx('moscowBattle.units.mkt.feat.name'), kind: 'ambush', plus: 3, text: AMBUSH, history: tx('moscowBattle.units.mkt.feat.history') } },
            { id: 'mdv', tag: tx('moscowBattle.units.mdv.tag'), side: 'red', name: tx('moscowBattle.units.mdv.name'), sub: tx('moscowBattle.units.mdv.sub'), kind: 'dragoon', at: [1, 8], hp: 8, atk: 5, def: 2, look: 'ushanka' },
            { id: 'mat', tag: tx('moscowBattle.units.mat.tag'), side: 'red', name: tx('moscowBattle.units.mat.name'), kind: 'at', at: [3, 7], hp: 7, atk: 4, def: 2 },
            { id: 'mcd', tag: tx('moscowBattle.units.mcd.tag'), side: 'red', name: tx('moscowBattle.units.mcd.name'), sub: tx('moscowBattle.units.mcd.sub'), kind: 'inf', at: [5, 7], hp: 7, atk: 4, def: 3 },
            { id: 'm78', tag: '78', side: 'red', name: tx('moscowBattle.units.m78.name'), sub: tx('moscowBattle.units.m78.sub'), kind: 'inf', at: [4, 6], hp: 10, atk: 6, def: 3, need: 0, look: 'ushanka' },
            { id: 'mart', tag: tx('moscowBattle.units.mart.tag'), side: 'red', name: tx('moscowBattle.units.mart.name'), kind: 'art', at: [3, 9], hp: 7, atk: 5, def: 1 },
            { id: 'mhq', tag: tx('moscowBattle.units.mhq.tag'), pic: 'hq', side: 'red', name: tx('moscowBattle.units.mhq.name'), sub: tx('moscowBattle.units.mhq.sub'), kind: 'inf', at: [4, 9], hp: 10, atk: 5, def: 3, card: 'reserve', look: 'ushanka' },
            { id: 'm5a', tag: tx('moscowBattle.units.m5a.tag'), side: 'red', name: tx('moscowBattle.units.m5a.name'), sub: tx('moscowBattle.units.m5a.sub'), kind: 'inf', at: [5, 9], hp: 9, atk: 5, def: 3, need: 3 },
            { id: 'm1s', tag: tx('moscowBattle.units.m1s.tag'), side: 'red', name: tx('moscowBattle.units.m1s.name'), sub: tx('moscowBattle.units.m1s.sub'), kind: 'ski', at: [0, 7], hp: 10, atk: 6, def: 3, arrive: 4, flag: 'reservesKept', look: 'ushanka' },
            { id: 'm1b', tag: tx('moscowBattle.units.m1b.tag'), side: 'red', name: tx('moscowBattle.units.m1b.name'), sub: tx('moscowBattle.units.m1b.sub'), kind: 'inf', at: [0, 8], hp: 10, atk: 6, def: 3, arrive: 4, flag: 'reservesKept', look: 'ushanka' },
            { id: 'm20', tag: tx('moscowBattle.units.m20.tag'), side: 'red', name: tx('moscowBattle.units.m20.name'), sub: tx('moscowBattle.units.m20.sub'), kind: 'inf', at: [1, 10], hp: 10, atk: 6, def: 3, arrive: 4, flag: 'reservesKept', look: 'ushanka' },
            // Lelyushenko's 30th Army, which came down on Klin from the north with the 1st Shock Army.
            { id: 'm30', tag: tx('moscowBattle.units.m30.tag'), side: 'red', name: tx('moscowBattle.units.m30.name'), sub: tx('moscowBattle.units.m30.sub'), kind: 'inf', at: [0, 6], hp: 10, atk: 5, def: 3, arrive: 5, look: 'ushanka' },
            { id: 'p7', tag: tx('moscowBattle.units.p7.tag'), side: 'axis', name: tx('moscowBattle.units.p7.name'), sub: tx('moscowBattle.units.p7.sub'), kind: 'tank', at: [1, 4], hp: 12, atk: 7, def: 3, role: 'push' },
            { id: 'p2', tag: tx('moscowBattle.units.p2.tag'), side: 'axis', name: tx('moscowBattle.units.p2.name'), sub: tx('moscowBattle.units.p2.sub'), kind: 'tank', at: [2, 3], hp: 12, atk: 7, def: 3, role: 'push' },
            { id: 'i35', tag: '35', side: 'axis', name: tx('moscowBattle.units.i35.name'), sub: tx('moscowBattle.units.i35.sub'), kind: 'inf', at: [3, 3], hp: 12, atk: 6, def: 3, role: 'push' },
            { id: 'iss', tag: tx('moscowBattle.units.iss.tag'), side: 'axis', name: tx('moscowBattle.units.iss.name'), sub: tx('moscowBattle.units.iss.sub'), kind: 'inf', at: [4, 3], hp: 13, atk: 7, def: 3, role: 'push' },
            { id: 'i106', tag: '106', side: 'axis', name: tx('moscowBattle.units.i106.name'), sub: tx('moscowBattle.units.i106.sub'), kind: 'inf', at: [0, 2], hp: 10, atk: 5, def: 3, role: 'field', reach: 2 },
            { id: 'i23', tag: tx('moscowBattle.units.i23.tag'), side: 'axis', name: tx('moscowBattle.units.i23.name'), sub: tx('moscowBattle.units.i23.sub'), kind: 'inf', at: [0, 3], hp: 10, atk: 5, def: 3, role: 'field', reach: 0 },
            // Klin was the 3rd Panzer Group's road junction and rear, held by
            // the 14th Motorised and the 6th Panzer; from turn 3 they follow the
            // spearhead, so Klin stands thin when the 1st Shock Army comes down
            // on it from the north.
            { id: 'i14m', tag: tx('moscowBattle.units.i14m.tag'), side: 'axis', name: tx('moscowBattle.units.i14m.name'), sub: tx('moscowBattle.units.i14m.sub'), kind: 'motor', at: [0, 4], hp: 11, atk: 6, def: 3, role: 'push', reach: 1, wake: 3 },
            { id: 'p6', tag: tx('moscowBattle.units.p6.tag'), side: 'axis', name: tx('moscowBattle.units.p6.name'), sub: tx('moscowBattle.units.p6.sub'), kind: 'tank', at: [1, 3], hp: 11, atk: 7, def: 3, role: 'push', reach: 1, wake: 3, person: [tx('moscowBattle.units.p6.person.0'), 'erhard-raus'], gift: { id: 'kampfgruppe', name: tx('moscowBattle.units.p6.gift.name'), kind: 'twice', turns: [4], who: [tx('moscowBattle.units.p6.gift.who.0'), 'erhard-raus'],
            text: tx('moscowBattle.units.p6.gift.text'),
            history: tx('moscowBattle.units.p6.gift.history') } },
            { id: 'p10', tag: tx('moscowBattle.units.p10.tag'), side: 'axis', name: tx('moscowBattle.units.p10.name'), sub: tx('moscowBattle.units.p10.sub'), kind: 'tank', at: [4, 0], hp: 12, atk: 7, def: 3, role: 'push', arrive: 2 },
            { id: 'p11', tag: tx('moscowBattle.units.p11.tag'), side: 'axis', name: tx('moscowBattle.units.p11.name'), sub: tx('moscowBattle.units.p11.sub'), kind: 'tank', at: [2, 0], hp: 12, atk: 7, def: 3, role: 'push', arrive: 2 },
        ],
        summary: tx('moscowBattle.summary'),
        brief: [
            tx('moscowBattle.brief.0'),
            tx('moscowBattle.brief.1'),
        ],
        mission: {
            result: [
                [tx('moscowBattle.mission.result.0.0'), tx('moscowBattle.mission.result.0.1')],
                [tx('moscowBattle.mission.result.1.0'), tx('moscowBattle.mission.result.1.1')],
            ],
            arrive: [
                [tx('moscowBattle.mission.arrive.0.0'), tx('moscowBattle.mission.arrive.0.1')],
                [tx('moscowBattle.mission.arrive.1.0'), tx('moscowBattle.mission.arrive.1.1')],
            ],
            board: [
                [tx('moscowBattle.mission.board.0.0'), tx('moscowBattle.mission.board.0.1')],
                [tx('moscowBattle.mission.board.1.0'), tx('moscowBattle.mission.board.1.1')],
                [tx('moscowBattle.mission.board.2.0'), tx('moscowBattle.mission.board.2.1')],
                [tx('moscowBattle.mission.board.3.0'), tx('moscowBattle.mission.board.3.1')],
            ],
        },
        history: tx('moscowBattle.history'),
    };

    // Stalingrad, September–November 1942: the 62nd Army in the ruins with
    // the Volga at its back. West (the steppe, the Germans) is left; the
    // river runs down column 7, the ferry crosses it at the landing.
    // Stalingrad, 13 September – 18 November 1942, by its three assaults. Turn 1 (13 September) the city is held by
    // what was left in it (the 112th on Mamayev Kurgan, the NKVD division at the station); the divisions cross as
    // they crossed: the 13th Guards on turn 2, the 95th and 284th on turn 3 (19–22 September) at the central landing,
    // the factories' divisions from turn 4 (the start of October), Lyudnikov on turn 5. The Germans' third assault
    // (14 October, the 14th Panzer and the 305th) starts before the factories, where their line then ran; a wave
    // that starts at the board's edge walks the ruins until the battle is over. On turn 7 the ice floes shut the crossings.
    const stalingradBattle = {
        id: 'stalingrad', sides: SIDES, kinds: ARMS, ground: 'steppe', front: 'south', final: false, outlast: true, prisoners: true,
        // The city as it lay along the Volga, with two landings: the central
        // one and the factories' (the 62nd Army's crossing after the central
        // landing was lost in late September). The army loses only when both
        // are entered (breach).
        breach: 2,
        // November: the ice floes on the Volga stop the boats (the last turn is fought without the crossings).
        weatherCalm: tx('stalingradBattle.weatherCalm'), weather: [{ from: 7, name: tx('stalingradBattle.weather.0.name'), note: tx('stalingradBattle.weather.0.note'), tiles: { F: '~' } }],
        scene: { picture: 'stalingrad-city' },
        title: tx('stalingradBattle.title'), date: tx('stalingradBattle.date'),
        settle: tx('stalingradBattle.settle'), board: tx('stalingradBattle.board'), enemyName: tx('stalingradBattle.enemyName'),
        pushNote: tx('stalingradBattle.pushNote'),
        huntNote: tx('stalingradBattle.huntNote'),
        legend: [['steppe', tx('stalingradBattle.legend.0.1')], ['ruins', tx('stalingradBattle.legend.1.1')], ['works', tx('stalingradBattle.legend.2.1')], ['heights', tx('stalingradBattle.legend.3.1')], ['kremlin', tx('stalingradBattle.legend.4.1')], ['docks', tx('stalingradBattle.legend.5.1')], ['river', tx('stalingradBattle.legend.6.1')], ['crossing', tx('stalingradBattle.legend.7.1')]],
        reward: { lostBy: -6 },
        supply: { player: [[4, 8], [1, 8]], enemy: [[4, 0], [1, 0], [7, 0]] },
        air: { turns: [1, 2, 3, 4, 5, 6], units: ['s112', 's95', 's10', 's13'], atk: 4, name: tx('stalingradBattle.air.name'), sub: 'Ju 87', ace: RICHTHOFEN },
        map: [
            '..rrWWd~.',
            '..rrWWNF.',
            '..rrrHd~.',
            '..rrrPd~.',
            '..rSrrLF.',
            '..rrrr.~.',
            '..rrr.d~.',
            '..r..Ed~.',
            '......d~.',
        ],
        voices: [
            { when: 'feat:off-the-boats', unit: 's13', who: [tx('stalingradBattle.voices.feat_off-the-boats.who.0'), 'alexander-rodimtsev'], text: tx('stalingradBattle.voices.feat_off-the-boats.text') },
            { when: 'start', unit: ['shq', 's112'], who: [tx('stalingradBattle.voices.start.who.0'), 'chuikov'], text: tx('stalingradBattle.voices.start.text') },
            { when: 'start', unit: ['a71', 'a295'], by: 'ags', who: [tx('stalingradBattle.voices.start.who.0#2'), 'friedrich-paulus'], text: tx('stalingradBattle.voices.start.text#2') },
            { when: 'air', unit: ['s112', 's10', 's13'], face: 'red-soldier-42', text: tx('stalingradBattle.voices.air.text') },
            { when: 'turn:2', unit: ['s13', 'shq'], who: [tx('stalingradBattle.voices.turn_2.who.0'), 'alexander-rodimtsev'], text: tx('stalingradBattle.voices.turn_2.text'), src: [tx('stalingradBattle.voices.turn_2.src.0'), ML('memo/russian/chuykov/06')] },
            { when: 'feat:pavlov-house', unit: 'spv', face: 'red-soldier-42', text: tx('stalingradBattle.voices.feat_pavlov-house.text') },
            { when: 'turn:6', unit: ['a71', 'a295', 'a24'], by: 'ags', text: tx('stalingradBattle.voices.turn_6.text') },
            { when: 'feat:hugging', unit: 'shq', who: [tx('stalingradBattle.voices.feat_hugging.who.0'), 'chuikov'], text: tx('stalingradBattle.voices.feat_hugging.text') },
        ],
        goals: [],
        protect: [{ at: [4, 6], name: tx('stalingradBattle.protect.0.name') }, { at: [1, 6], name: tx('stalingradBattle.protect.1.name') }],
        towns: [[tx('stalingradBattle.towns.0.0'), 4, 6], [tx('stalingradBattle.towns.1.0'), 1, 6]],
        places: [[tx('stalingradBattle.places.0.0'), 0, 4.5], [tx('stalingradBattle.places.1.0'), 2, 5], [tx('stalingradBattle.places.2.0'), 4, 3], [tx('stalingradBattle.places.3.0'), 3, 5], [tx('stalingradBattle.places.4.0'), 7, 5], [tx('stalingradBattle.places.5.0'), 2, 7], [tx('stalingradBattle.places.6.0'), 6, 8]],
        turnLimit: 7,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('stalingradBattle.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            r: { name: tx('stalingradBattle.terrain.r.name'), cost: 2, def: 2, cls: 'ruins' },
            W: { name: tx('stalingradBattle.terrain.W.name'), cost: 2, def: 2, cls: 'works' },
            H: { name: tx('stalingradBattle.terrain.H.name'), cost: 2, def: 2, cls: 'heights' },
            S: { name: tx('stalingradBattle.terrain.S.name'), cost: 2, def: 2, cls: 'ruins' },
            P: { name: tx('stalingradBattle.terrain.P.name'), cost: 2, def: 3, cls: 'kremlin' },
            E: { name: tx('stalingradBattle.terrain.E.name'), cost: 2, def: 2, cls: 'works' },
            d: { name: tx('stalingradBattle.terrain.d.name'), cost: 1, def: 0, cls: 'docks' },
            L: { name: tx('stalingradBattle.terrain.L.name'), cost: 1, def: 1, cls: 'docks' },
            N: { name: tx('stalingradBattle.terrain.N.name'), cost: 1, def: 1, cls: 'docks' },
            '~': { name: tx('stalingradBattle.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            F: { name: tx('stalingradBattle.terrain.F.name'), cost: 99, def: 0, water: true, supply: true, cls: 'crossing' },
        },
        units: [
            { id: 's112', tag: '112', side: 'red', name: tx('stalingradBattle.units.s112.name'), sub: tx('stalingradBattle.units.s112.sub'), kind: 'inf', at: [2, 5], hp: 7, atk: 5, def: 3, lead: true },
            { id: 's95', tag: '95', side: 'red', name: tx('stalingradBattle.units.s95.name'), sub: tx('stalingradBattle.units.s95.sub'), kind: 'inf', at: [3, 6], hp: 10, atk: 5, def: 3, arrive: 3 },
            { id: 's284', tag: '284', side: 'red', name: tx('stalingradBattle.units.s284.name'), sub: tx('stalingradBattle.units.s284.sub'), kind: 'inf', at: [5, 6], hp: 10, atk: 5, def: 3, arrive: 3 },
            { id: 's308', tag: '308', side: 'red', name: tx('stalingradBattle.units.s308.name'), sub: tx('stalingradBattle.units.s308.sub'), kind: 'inf', at: [1, 5], hp: 9, atk: 5, def: 3, need: 0, arrive: 4 },
            { id: 's10', tag: tx('stalingradBattle.units.s10.tag'), side: 'red', name: tx('stalingradBattle.units.s10.name'), sub: tx('stalingradBattle.units.s10.sub'), kind: 'inf', at: [4, 3], hp: 8, atk: 4, def: 3 },
            { id: 's92', tag: tx('stalingradBattle.units.s92.tag'), side: 'red', name: tx('stalingradBattle.units.s92.name'), sub: tx('stalingradBattle.units.s92.sub'), kind: 'inf', at: [7, 5], hp: 8, atk: 5, def: 3, look: 'sailor' },
            { id: 'spv', tag: tx('stalingradBattle.units.spv.tag'), pic: 'mg', side: 'red', name: tx('stalingradBattle.units.spv.name'), sub: tx('stalingradBattle.units.spv.sub'), kind: 'garrison', at: [3, 5], hp: 6, atk: 4, def: 3, arrive: 3,
                feat: { id: 'pavlov-house', name: tx('stalingradBattle.units.spv.feat.name'), kind: 'brace', def: 3, text: tx('stalingradBattle.units.spv.feat.text'), history: tx('stalingradBattle.units.spv.feat.history') } },
            { id: 'shq', tag: tx('stalingradBattle.units.shq.tag'), pic: 'hq', side: 'red', name: tx('stalingradBattle.units.shq.name'), sub: tx('stalingradBattle.units.shq.sub'), kind: 'hq', at: [4, 6], hp: 6, atk: 3, def: 3, person: [tx('stalingradBattle.units.shq.person.0'), 'chuikov'],
                feat: { id: 'hugging', name: tx('stalingradBattle.units.shq.feat.name'), kind: 'hug', plus: 2, text: tx('stalingradBattle.units.shq.feat.text') + HQ_RESTS, history: tx('stalingradBattle.units.shq.feat.history') } },
            { id: 'sgun', tag: tx('stalingradBattle.units.sgun.tag'), side: 'red', name: tx('stalingradBattle.units.sgun.name'), sub: tx('stalingradBattle.units.sgun.sub'), kind: 'longart', at: [3, 8], hp: 8, atk: 5, def: 1,
                feat: { id: 'volga-guns', name: tx('stalingradBattle.units.sgun.feat.name'), kind: 'barrage', plus: 2, text: tx('stalingradBattle.units.sgun.feat.text'), history: tx('stalingradBattle.units.sgun.feat.history') } },
            { id: 's13', tag: tx('stalingradBattle.units.s13.tag'), side: 'red', name: tx('stalingradBattle.units.s13.name'), sub: tx('stalingradBattle.units.s13.sub'), kind: 'inf', at: [4, 6], hp: 11, atk: 6, def: 3, arrive: 2, person: [tx('stalingradBattle.units.s13.person.0'), 'alexander-rodimtsev'], look: 'helmet',
                feat: { id: 'off-the-boats', name: tx('stalingradBattle.units.s13.feat.name'), kind: 'again', text: tx('stalingradBattle.units.s13.feat.text'), history: tx('stalingradBattle.units.s13.feat.history') } },
            { id: 's39', tag: tx('stalingradBattle.units.s39.tag'), side: 'red', name: tx('stalingradBattle.units.s39.name'), sub: tx('stalingradBattle.units.s39.sub'), kind: 'inf', at: [2, 6], hp: 9, atk: 5, def: 3, arrive: 4, need: 3 },
            { id: 's37', tag: tx('stalingradBattle.units.s37.tag'), side: 'red', name: tx('stalingradBattle.units.s37.name'), sub: tx('stalingradBattle.units.s37.sub'), kind: 'inf', at: [0, 6], hp: 10, atk: 5, def: 3, arrive: 4 },
            { id: 's138', tag: '138', side: 'red', name: tx('stalingradBattle.units.s138.name'), sub: tx('stalingradBattle.units.s138.sub'), kind: 'inf', at: [1, 6], hp: 10, atk: 5, def: 3, arrive: 5, card: 'reserve' },
            { id: 'a71', tag: '71', side: 'axis', name: tx('stalingradBattle.units.a71.name'), sub: tx('stalingradBattle.units.a71.sub'), kind: 'inf', at: [4, 2], hp: 12, atk: 7, def: 3, role: 'push' },
            { id: 'a295', tag: '295', side: 'axis', name: tx('stalingradBattle.units.a295.name'), sub: tx('stalingradBattle.units.a295.sub'), kind: 'inf', at: [3, 1], hp: 12, atk: 7, def: 3, role: 'push' },
            { id: 'a94', tag: '94', side: 'axis', name: tx('stalingradBattle.units.a94.name'), sub: tx('stalingradBattle.units.a94.sub'), kind: 'inf', at: [6, 2], hp: 12, atk: 7, def: 3, role: 'push' },
            { id: 'a24', tag: tx('stalingradBattle.units.a24.tag'), side: 'axis', name: tx('stalingradBattle.units.a24.name'), sub: tx('stalingradBattle.units.a24.sub'), kind: 'tank', at: [8, 1], hp: 12, atk: 8, def: 3, role: 'push' },
            { id: 'a389', tag: '389', side: 'axis', name: tx('stalingradBattle.units.a389.name'), sub: tx('stalingradBattle.units.a389.sub'), kind: 'inf', at: [1, 1], hp: 12, atk: 7, def: 3, role: 'field', reach: 9 },
            { id: 'a14', tag: tx('stalingradBattle.units.a14.tag'), side: 'axis', name: tx('stalingradBattle.units.a14.name'), sub: tx('stalingradBattle.units.a14.sub'), kind: 'tank', at: [1, 3], hp: 12, atk: 8, def: 3, role: 'push', arrive: 5 },
            { id: 'a305', tag: '305', side: 'axis', name: tx('stalingradBattle.units.a305.name'), sub: tx('stalingradBattle.units.a305.sub'), kind: 'inf', at: [0, 3], hp: 12, atk: 7, def: 3, role: 'push', arrive: 5 },
            { id: 'a100', tag: tx('stalingradBattle.units.a100.tag'), side: 'axis', name: tx('stalingradBattle.units.a100.name'), sub: tx('stalingradBattle.units.a100.sub'), kind: 'inf', at: [3, 1], hp: 12, atk: 7, def: 3, role: 'field', reach: 9, arrive: 3 },
            { id: 'aart', tag: tx('stalingradBattle.units.aart.tag'), side: 'axis', name: tx('stalingradBattle.units.aart.name'), kind: 'art', at: [5, 2], hp: 8, atk: 6, def: 1, role: 'field', reach: 1 },
            { id: 'a29', tag: tx('stalingradBattle.units.a29.tag'), side: 'axis', name: tx('stalingradBattle.units.a29.name'), sub: tx('stalingradBattle.units.a29.sub'), kind: 'motor', at: [7, 1], hp: 11, atk: 6, def: 3, role: 'push' },
            { id: 'a60', tag: tx('stalingradBattle.units.a60.tag'), side: 'axis', name: tx('stalingradBattle.units.a60.name'), sub: tx('stalingradBattle.units.a60.sub'), kind: 'motor', at: [0, 2], hp: 11, atk: 6, def: 3, role: 'field', reach: 9, arrive: 3 },
        ],
        summary: tx('stalingradBattle.summary'),
        brief: [
            tx('stalingradBattle.brief.0'),
            tx('stalingradBattle.brief.1'),
        ],
        mission: {
            result: [
                [tx('stalingradBattle.mission.result.0.0'), tx('stalingradBattle.mission.result.0.1')],
            ],
            arrive: [
                [tx('stalingradBattle.mission.arrive.0.0'), tx('stalingradBattle.mission.arrive.0.1')],
                [tx('stalingradBattle.mission.arrive.1.0'), tx('stalingradBattle.mission.arrive.1.1')],
            ],
            board: [
                [tx('stalingradBattle.mission.board.0.0'), tx('stalingradBattle.mission.board.0.1')],
                [tx('stalingradBattle.mission.board.1.0'), tx('stalingradBattle.mission.board.1.1')],
                [tx('stalingradBattle.mission.board.2.0'), tx('stalingradBattle.mission.board.2.1')],
                [tx('stalingradBattle.mission.board.3.0'), tx('stalingradBattle.mission.board.3.1')],
            ],
        },
        history: tx('stalingradBattle.history'),
        wings: [
            { id: 'w8f', name: tx('stalingradBattle.wings.w8f.name'), sub: tx('stalingradBattle.wings.w8f.sub'), kind: 'fighter', hp: 1, ace: { id: 'litvyak', name: tx('stalingradBattle.wings.w8f.ace.name'), kind: 'hunter', cut: 1, turns: 2, who: [tx('stalingradBattle.wings.w8f.ace.who.0'), 'lydia-litvyak'],
            text: tx('stalingradBattle.wings.w8f.ace.text'),
            history: tx('stalingradBattle.wings.w8f.ace.history') } },
        ],
    };

    // Uranus, 19–23 November 1942: two pincers through the Romanian armies
    // to the Don bridge at Kalach and Sovetsky east of it. The Don runs
    // along the top of the board and turns south down column 7; the Sixth
    // Army sits east of it, fed from the west over the Kalach bridge.
    const uranusBattle = {
        id: 'uranus', sides: SIDES, kinds: ARMS, front: 'south', final: false, prisoners: true, goalsAll: true,
        scene: { picture: 'uranus' },
        title: tx('uranusBattle.title'), date: tx('uranusBattle.date'),
        settle: tx('uranusBattle.settle'), board: tx('uranusBattle.board'), enemyName: tx('uranusBattle.enemyName'),
        legend: [['snow', tx('uranusBattle.legend.0.1')], ['forest', tx('uranusBattle.legend.1.1')], ['trench', tx('uranusBattle.legend.2.1')], ['river', tx('uranusBattle.legend.3.1')], ['bridge', tx('uranusBattle.legend.4.1')], ['town', tx('uranusBattle.legend.5.1')], ['city', tx('uranusBattle.legend.6.1')]],
        reward: { quick: 4, quickBy: 3, lostBy: -6, carry: { pressure: -2 } },
        supply: { player: [[1, 0], [8, 12]], enemy: [[4, 0], [5, 0], [6, 0]] },
        // Kalach stands on the Don's left (east) bank, beyond the bridge, and
        // Sovetsky a little further east.
        map: [
            '~~~~~~~~.....',
            '.......~...S.',
            '.ttttt.~..SS.',
            '.......~.....',
            '...f...~.....',
            '.......BK.V..',
            '.......~.....',
            '.......~.tttt',
            '.......~.....',
        ],
        voices: [
            { when: 'start', unit: ['u26', 'uart'], who: [tx('uranusBattle.voices.start.who.0'), 'nikolai-vatutin'], text: tx('uranusBattle.voices.start.text') },
            { when: 'start', unit: ['r13', 'r14'], by: 'romania', text: tx('uranusBattle.voices.start.text#2') },
            { when: 'start', unit: ['u4m', 'u51'], who: [tx('uranusBattle.voices.start.who.0#2'), 'andrei-yeryomenko'], text: tx('uranusBattle.voices.start.text#3') },
            { when: 'feat:headlights', unit: 'u26', face: 'red-soldier-42', text: tx('uranusBattle.voices.feat_headlights.text') },
            { when: 'cut', unit: ['u26', 'u1t', 'u21a', 'u4m'], face: 'red-soldier-42', text: tx('uranusBattle.voices.cut.text') },
            { when: 'goal', unit: ['u26', 'u4m', 'u1t', 'u13'], who: [tx('uranusBattle.voices.goal.who.0'), 'vasilevsky'], text: tx('uranusBattle.voices.goal.text') },
        ],
        goals: [{ at: [5, 7], name: tx('uranusBattle.goals.0.name') }, { at: [5, 10], name: tx('uranusBattle.goals.1.name') }],
        towns: [[tx('uranusBattle.towns.0.0'), 5, 8], [tx('uranusBattle.towns.1.0'), 5, 10]],
        places: [[tx('uranusBattle.places.0.0'), 0, 3], [tx('uranusBattle.places.1.0'), 7, 7], [tx('uranusBattle.places.2.0'), 1, 2.2], [tx('uranusBattle.places.3.0'), 8, 9.2], [tx('uranusBattle.places.4.0'), 1, 11.6]],
        areas: [{ name: tx('uranusBattle.areas.0.name'), tiles: [[1, 10], [1, 11], [2, 10], [2, 11], [2, 12], [3, 10]] }],
        turnLimit: 6,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('uranusBattle.terrain.dot.name'), cost: 1, def: 0, cls: 'snow' },
            f: { name: tx('uranusBattle.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            t: { name: tx('uranusBattle.terrain.t.name'), cost: 2, def: 2, fort: 'romanian', cls: 'trench' },
            '~': { name: tx('uranusBattle.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            B: { name: tx('uranusBattle.terrain.B.name'), cost: 1, def: 0, span: true, cls: 'bridge' },
            K: { name: tx('uranusBattle.terrain.K.name'), cost: 1, def: 1, cls: 'town' },
            V: { name: tx('uranusBattle.terrain.V.name'), cost: 1, def: 1, cls: 'town' },
            S: { name: tx('uranusBattle.terrain.S.name'), cost: 1, def: 1, cls: 'city' },
        },
        sky: 1, grounded: [1, 2], skyWing: { name: tx('uranusBattle.skyWing.name'), sub: tx('uranusBattle.skyWing.sub'), hp: 2 },
        lesson: {
            air: {
                sky: tx('uranusBattle.lesson.air.sky'),
                cover: tx('uranusBattle.lesson.air.cover'),
                strike: tx('uranusBattle.lesson.air.strike'),
                flown: tx('uranusBattle.lesson.air.flown'),
            },
        },
        wings: [
            { id: 'w17s', name: tx('uranusBattle.wings.w17s.name'), sub: tx('uranusBattle.wings.w17s.sub'), kind: 'strike', hp: 4, atk: 4 },
            { id: 'w17f', name: tx('uranusBattle.wings.w17f.name'), sub: tx('uranusBattle.wings.w17f.sub'), kind: 'fighter', hp: 3 },
        ],
        units: [
            { id: 'u21a', tag: tx('uranusBattle.units.u21a.tag'), side: 'red', name: tx('uranusBattle.units.u21a.name'), sub: tx('uranusBattle.units.u21a.sub'), kind: 'inf', at: [1, 1], hp: 10, atk: 5, def: 3, lead: true },
            { id: 'u4t', tag: tx('uranusBattle.units.u4t.tag'), side: 'red', name: tx('uranusBattle.units.u4t.name'), sub: tx('uranusBattle.units.u4t.sub'), kind: 'tank', at: [1, 5], hp: 10, atk: 6, def: 3 },
            { id: 'u1t', tag: tx('uranusBattle.units.u1t.tag'), side: 'red', name: tx('uranusBattle.units.u1t.name'), sub: tx('uranusBattle.units.u1t.sub'), kind: 'tank', at: [1, 2], hp: 10, atk: 6, def: 3, flag: 'uranusReady' },
            { id: 'uart', tag: tx('uranusBattle.units.uart.tag'), side: 'red', name: tx('uranusBattle.units.uart.name'), sub: tx('uranusBattle.units.uart.sub'), kind: 'art', at: [1, 3], hp: 7, atk: 6, def: 1,
                feat: { id: 'artillery-day', name: tx('uranusBattle.units.uart.feat.name'), kind: 'prep', dmg: 3, text: tx('uranusBattle.units.uart.feat.text'), history: tx('uranusBattle.units.uart.feat.history') } },
            { id: 'u26', tag: tx('uranusBattle.units.u26.tag'), side: 'red', name: tx('uranusBattle.units.u26.name'), sub: tx('uranusBattle.units.u26.sub'), kind: 'tank', at: [1, 4], hp: 10, atk: 6, def: 3, flag: 'uranusReady',
                feat: { id: 'headlights', name: tx('uranusBattle.units.u26.feat.name'), kind: 'ride', mv: 3, text: tx('uranusBattle.units.u26.feat.text'), history: tx('uranusBattle.units.u26.feat.history') } },
            { id: 'u65', tag: tx('uranusBattle.units.u65.tag'), side: 'red', name: tx('uranusBattle.units.u65.name'), sub: tx('uranusBattle.units.u65.sub'), kind: 'inf', at: [1, 6], hp: 10, atk: 5, def: 3 },
            { id: 'u3c', tag: tx('uranusBattle.units.u3c.tag'), side: 'red', name: tx('uranusBattle.units.u3c.name'), sub: tx('uranusBattle.units.u3c.sub'), kind: 'dragoon', at: [2, 6], hp: 8, atk: 5, def: 2, need: 2 },
            { id: 'u2g', tag: tx('uranusBattle.units.u2g.tag'), side: 'red', name: tx('uranusBattle.units.u2g.name'), sub: tx('uranusBattle.units.u2g.sub'), kind: 'inf', at: [1, 0], hp: 10, atk: 5, def: 3, card: 'reserve' },
            { id: 'u51', tag: tx('uranusBattle.units.u51.tag'), side: 'red', name: tx('uranusBattle.units.u51.name'), sub: tx('uranusBattle.units.u51.sub'), kind: 'inf', at: [8, 9], hp: 10, atk: 5, def: 3, arrive: 2 },
            { id: 'u4m', tag: tx('uranusBattle.units.u4m.tag'), side: 'red', name: tx('uranusBattle.units.u4m.name'), sub: tx('uranusBattle.units.u4m.sub'), kind: 'tank', at: [8, 10], hp: 10, atk: 6, def: 3, arrive: 2 },
            { id: 'u13', tag: tx('uranusBattle.units.u13.tag'), side: 'red', name: tx('uranusBattle.units.u13.name'), sub: tx('uranusBattle.units.u13.sub'), kind: 'tank', at: [8, 11], hp: 8, atk: 5, def: 3, need: 3, arrive: 2 },
            { id: 'u57', tag: tx('uranusBattle.units.u57.tag'), side: 'red', name: tx('uranusBattle.units.u57.name'), sub: tx('uranusBattle.units.u57.sub'), kind: 'inf', at: [8, 12], hp: 9, atk: 5, def: 3, arrive: 2 },
            // West to east: the II Corps (9th, 14th), the V Corps (5th, 6th), then the IV Corps' 13th before the 21st Army at Kletskaya
            // (r13e; the id r13 is the 9th, as its text keys have been since the board was first corrected).
            { id: 'r13', tag: tx('uranusBattle.units.r13.tag'), side: 'axis', name: tx('uranusBattle.units.r13.name'), sub: tx('uranusBattle.units.r13.sub'), kind: 'inf', at: [2, 1], hp: 9, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'r14', tag: tx('uranusBattle.units.r14.tag'), side: 'axis', name: tx('uranusBattle.units.r14.name'), sub: tx('uranusBattle.units.r14.sub'), kind: 'inf', at: [2, 2], hp: 9, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'r5', tag: tx('uranusBattle.units.r5.tag'), side: 'axis', name: tx('uranusBattle.units.r5.name'), sub: tx('uranusBattle.units.r5.sub'), kind: 'inf', at: [2, 3], hp: 9, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'r6', tag: tx('uranusBattle.units.r6.tag'), side: 'axis', name: tx('uranusBattle.units.r6.name'), sub: tx('uranusBattle.units.r6.sub'), kind: 'inf', at: [2, 4], hp: 10, atk: 4, def: 2, role: 'field', reach: 1, person: [tx('uranusBattle.units.r6.person.0'), 'mihail-lascar'], gift: { id: 'lascar', name: tx('uranusBattle.units.r6.gift.name'), kind: 'stand', who: [tx('uranusBattle.units.r6.gift.who.0'), 'mihail-lascar'],
            text: tx('uranusBattle.units.r6.gift.text'),
            history: tx('uranusBattle.units.r6.gift.history') } },
            { id: 'r13e', tag: tx('uranusBattle.units.r13e.tag'), side: 'axis', name: tx('uranusBattle.units.r13e.name'), sub: tx('uranusBattle.units.r13e.sub'), kind: 'inf', at: [2, 5], hp: 9, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'r1t', tag: tx('uranusBattle.units.r1t.tag'), side: 'axis', name: tx('uranusBattle.units.r1t.name'), sub: tx('uranusBattle.units.r1t.sub'), kind: 'tank', at: [3, 3], hp: 8, atk: 5, def: 2, role: 'field', reach: 3 },
            { id: 'g22', tag: tx('uranusBattle.units.g22.tag'), side: 'axis', name: tx('uranusBattle.units.g22.name'), sub: tx('uranusBattle.units.g22.sub'), kind: 'tank', at: [5, 2], hp: 12, atk: 7, def: 3, role: 'field', reach: 9, wake: 2 },
            { id: 'gkl', tag: tx('uranusBattle.units.gkl.tag'), side: 'axis', name: tx('uranusBattle.units.gkl.name'), sub: tx('uranusBattle.units.gkl.sub'), kind: 'garrison', at: [5, 8], hp: 8, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'gbr', tag: tx('uranusBattle.units.gbr.tag'), side: 'axis', name: tx('uranusBattle.units.gbr.name'), sub: tx('uranusBattle.units.gbr.sub'), kind: 'garrison', at: [5, 7], hp: 8, atk: 4, def: 3, role: 'field', reach: 0 },
            { id: 'gsv', tag: tx('uranusBattle.units.gsv.tag'), side: 'axis', name: tx('uranusBattle.units.gsv.name'), sub: tx('uranusBattle.units.gsv.sub'), kind: 'garrison', at: [5, 10], hp: 8, atk: 4, def: 2, role: 'field', reach: 0 },
            { id: 'g16', tag: tx('uranusBattle.units.g16.tag'), side: 'axis', name: tx('uranusBattle.units.g16.name'), sub: tx('uranusBattle.units.g16.sub'), kind: 'tank', at: [2, 9], hp: 12, atk: 7, def: 3, role: 'field', reach: 9, wake: 3 },
            { id: 'g14', tag: tx('uranusBattle.units.g14.tag'), side: 'axis', name: tx('uranusBattle.units.g14.name'), sub: tx('uranusBattle.units.g14.sub'), kind: 'tank', at: [3, 6], hp: 11, atk: 7, def: 3, role: 'field', reach: 9, wake: 2, flag: 'uranusReady' },
            // When the reserves went into the northern counter-attacks
            // (stalingrad 「feed」), the 14th Panzer was held on the land bridge
            // north of the city and comes from east of the Don, not from beside
            // Kalach (the road without the 5th Tank Army's two corps was 0% for
            // the ordinary player; scripts/content/war-shape/roads/).
            { id: 'g14e', tag: tx('uranusBattle.units.g14e.tag'), side: 'axis', name: tx('uranusBattle.units.g14e.name'), sub: tx('uranusBattle.units.g14e.sub'), kind: 'tank', at: [3, 9], hp: 11, atk: 7, def: 3, role: 'field', reach: 9, wake: 2, noFlag: 'uranusReady' },
            { id: 'g24', tag: tx('uranusBattle.units.g24.tag'), side: 'axis', name: tx('uranusBattle.units.g24.name'), sub: tx('uranusBattle.units.g24.sub'), kind: 'tank', at: [3, 10], hp: 11, atk: 7, def: 3, role: 'field', reach: 9, wake: 4 },
            { id: 'g6a', tag: tx('uranusBattle.units.g6a.tag'), side: 'axis', name: tx('uranusBattle.units.g6a.name'), sub: tx('uranusBattle.units.g6a.sub'), kind: 'inf', at: [1, 11], hp: 12, atk: 6, def: 3, role: 'field', reach: 2 },
            { id: 'g6b', tag: tx('uranusBattle.units.g6b.tag'), side: 'axis', name: tx('uranusBattle.units.g6b.name'), sub: tx('uranusBattle.units.g6b.sub'), kind: 'inf', at: [2, 12], hp: 12, atk: 6, def: 3, role: 'field', reach: 2 },
            { id: 'g29', tag: tx('uranusBattle.units.g29.tag'), side: 'axis', name: tx('uranusBattle.units.g29.name'), sub: tx('uranusBattle.units.g29.sub'), kind: 'motor', at: [6, 11], hp: 12, atk: 7, def: 3, role: 'field', reach: 4, wake: 2 },
            { id: 'r20', tag: tx('uranusBattle.units.r20.tag'), side: 'axis', name: tx('uranusBattle.units.r20.name'), sub: tx('uranusBattle.units.r20.sub'), kind: 'inf', at: [7, 9], hp: 9, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'r2', tag: tx('uranusBattle.units.r2.tag'), side: 'axis', name: tx('uranusBattle.units.r2.name'), sub: tx('uranusBattle.units.r2.sub'), kind: 'inf', at: [7, 10], hp: 9, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'r18', tag: tx('uranusBattle.units.r18.tag'), side: 'axis', name: tx('uranusBattle.units.r18.name'), sub: tx('uranusBattle.units.r18.sub'), kind: 'inf', at: [7, 12], hp: 9, atk: 4, def: 2, role: 'field', reach: 1 },
        ],
        summary: tx('uranusBattle.summary'),
        brief: [
            tx('uranusBattle.brief.0'),
            tx('uranusBattle.brief.1'),
        ],
        mission: {
            result: [
                [tx('uranusBattle.mission.result.0.0'), tx('uranusBattle.mission.result.0.1')],
                [tx('uranusBattle.mission.result.1.0'), tx('uranusBattle.mission.result.1.1')],
            ],
            arrive: [
                [tx('uranusBattle.mission.arrive.0.0'), tx('uranusBattle.mission.arrive.0.1')],
            ],
            board: [
                [tx('uranusBattle.mission.board.0.0'), tx('uranusBattle.mission.board.0.1')],
                [tx('uranusBattle.mission.board.1.0'), tx('uranusBattle.mission.board.1.1')],
            ],
            plan: [
                ['', [tx('uranusBattle.mission.plan.0.1.0'), tx('uranusBattle.mission.plan.0.1.1'), tx('uranusBattle.mission.plan.0.1.2')]],
            ],
        },
        history: tx('uranusBattle.history'),
    };

    // Kursk, the southern face, 5–12 July 1943: Hoth's armour comes north
    // through the defence belts for Oboyan and Prokhorovka.
    const kurskBattle = {
        id: 'kursk', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'southwest', final: false, outlast: true, prisoners: true, when: { choice: 'defend' },
        // The thunderstorms of 12 July keep both air forces down on the turn the 5th Guards Tank Army comes.
        grounded: [4],
        groundedName: tx('kurskBattle.groundedName'),
        scene: { picture: 'kursk' },
        title: tx('kurskBattle.title'), date: tx('kurskBattle.date'),
        settle: tx('kurskBattle.settle'), board: tx('kurskBattle.board'), enemyName: tx('kurskBattle.enemyName'),
        pushNote: tx('kurskBattle.pushNote'),
        legend: [['steppe', tx('kurskBattle.legend.0.1')], ['forest', tx('kurskBattle.legend.1.1')], ['trench', tx('kurskBattle.legend.2.1')], ['town', tx('kurskBattle.legend.3.1')], ['canal', tx('kurskBattle.legend.4.1')]],
        reward: { lostBy: -6 },
        supply: { player: [[0, 2], [0, 8], [0, 5]], enemy: [[6, 2], [6, 5], [6, 8]] },
        air: [
            // The Kuban won (flag kubanWon): the dive bombers, worn down there, come once and lighter;
            // a second attack wing as large as the Kuban's own (w4s); and Kozhedub, who shot down his first there,
            // with the attack wing he covered (w2s).
            { turns: [1, 2], units: ['kat1', 'kat2', 'k52'], atk: 4, name: tx('kurskBattle.air.0.name'), sub: 'Ju 87', noFlag: 'kubanWon' },
            { turns: [1], units: ['kat1', 'kat2', 'k52'], atk: 3, name: tx('kurskBattle.air.0.name'), sub: 'Ju 87', flag: 'kubanWon' },
        ],
        sky: 1, skyWing: { name: tx('kurskBattle.skyWing.name'), sub: 'Bf 109', hp: 3 },
        wings: [
            { id: 'w2s', name: tx('kurskBattle.wings.w2s.name'), sub: tx('kurskBattle.wings.w2s.sub'), kind: 'strike', hp: 3, atk: 4, ace: { id: 'kozhedub-first', name: tx('kurskBattle.wings.w2s.ace.name'), kind: 'escort', plus: 1, who: [tx('kurskBattle.wings.w2s.ace.who.0'), 'ivan-kozhedub'],
            text: tx('kurskBattle.wings.w2s.ace.text'),
            history: tx('kurskBattle.wings.w2s.ace.history') } },
            { id: 'w2f', name: tx('kurskBattle.wings.w2f.name'), sub: tx('kurskBattle.wings.w2f.sub'), kind: 'fighter', hp: 3, ace: { id: 'gorovets', name: tx('kurskBattle.wings.w2f.ace.name'), kind: 'nine', who: [tx('kurskBattle.wings.w2f.ace.who.0'), 'alexander-gorovets'],
            text: tx('kurskBattle.wings.w2f.ace.text'),
            history: tx('kurskBattle.wings.w2f.ace.history') } },
            { id: 'w4s', name: tx('kurskBattle.wings.w4s.name'), sub: tx('kurskBattle.wings.w4s.sub'), kind: 'strike', hp: 4, atk: 4, flag: 'kubanWon' },
        ],
        map: [
            '..O........',
            'rrrrrrrrP..',
            '.tt...tt...',
            '....f....f.',
            '..ttt.ttt..',
            '...........',
            '...........',
        ],
        voices: [
            { when: 'start', unit: ['khq', 'k52'], who: [tx('kurskBattle.voices.start.who.0'), 'nikolai-vatutin'], text: tx('kurskBattle.voices.start.text') },
            { when: 'start', unit: ['lah', 'gd'], by: 'ags', who: [tx('kurskBattle.voices.start.who.0#2'), 'hermann-hoth'], text: tx('kurskBattle.voices.start.text#2') },
            { when: 'start', unit: 'k1t', who: [tx('kurskBattle.voices.start.who.0#3'), 'mikhail-katukov'], text: tx('kurskBattle.voices.start.text#3') },
            { when: 'air', unit: ['kat1', 'kat2', 'k52'], face: 'red-soldier-43', text: tx('kurskBattle.voices.air.text') },
            { when: 'turn:4', unit: ['k5t', 'k5u', 'khq'], who: [tx('kurskBattle.voices.turn_4.who.0'), 'pavel-rotmistrov'], text: tx('kurskBattle.voices.turn_4.text') },
            { when: 'feat:close-in', unit: ['k5t', 'k5u'], face: 'red-soldier-43', text: tx('kurskBattle.voices.feat_close-in.text') },
            { when: 'feat:dug-in', unit: 'k1t', who: [tx('kurskBattle.voices.feat_dug-in.who.0'), 'mikhail-katukov'], text: tx('kurskBattle.voices.feat_dug-in.text') },
            { when: 'feat:shturmovik', unit: 'khq', who: [tx('kurskBattle.voices.feat_shturmovik.who.0'), 'nikolai-vatutin'], text: tx('kurskBattle.voices.feat_shturmovik.text') },
        ],
        goals: [],
        protect: [{ at: [0, 2], name: tx('kurskBattle.protect.0.name') }, { at: [1, 8], name: tx('kurskBattle.protect.1.name') }],
        towns: [[tx('kurskBattle.towns.0.0'), 0, 2], [tx('kurskBattle.towns.1.0'), 1, 8]],
        places: [[tx('kurskBattle.places.0.0'), 0, 5], [tx('kurskBattle.places.1.0'), 6, 5], [tx('kurskBattle.places.2.0'), 5, 5], [tx('kurskBattle.places.3.0'), 3, 2]],
        turnLimit: 7,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('kurskBattle.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('kurskBattle.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            t: { name: tx('kurskBattle.terrain.t.name'), cost: 2, def: 2, fort: 'belt', cls: 'trench' },
            O: { name: tx('kurskBattle.terrain.O.name'), cost: 1, def: 1, cls: 'town' },
            P: { name: tx('kurskBattle.terrain.P.name'), cost: 1, def: 1, cls: 'town' },
            // The Psel: Oboyan lies behind it, Prokhorovka south of its upper reach (Totenkopf crossed on 10 July).
            r: { name: tx('kurskBattle.terrain.r.name'), cost: 2, def: 0, cls: 'canal' },
        },
        units: [
            { id: 'k52', tag: tx('kurskBattle.units.k52.tag'), side: 'red', name: tx('kurskBattle.units.k52.name'), sub: tx('kurskBattle.units.k52.sub'), kind: 'inf', at: [4, 7], hp: 10, atk: 5, def: 3, lead: true, look: 'helmet' },
            { id: 'k67', tag: tx('kurskBattle.units.k67.tag'), side: 'red', name: tx('kurskBattle.units.k67.name'), sub: tx('kurskBattle.units.k67.sub'), kind: 'inf', at: [4, 3], hp: 10, atk: 5, def: 3, look: 'helmet' },
            { id: 'k375', tag: '375', side: 'red', name: tx('kurskBattle.units.k375.name'), sub: tx('kurskBattle.units.k375.sub'), kind: 'inf', at: [4, 8], hp: 9, atk: 5, def: 3, need: 0 },
            { id: 'kat1', tag: tx('kurskBattle.units.kat1.tag'), side: 'red', name: tx('kurskBattle.units.kat1.name'), sub: tx('kurskBattle.units.kat1.sub'), kind: 'at', at: [4, 2], hp: 7, atk: 5, def: 2 },
            { id: 'kat2', tag: tx('kurskBattle.units.kat2.tag'), side: 'red', name: tx('kurskBattle.units.kat2.name'), sub: tx('kurskBattle.units.kat2.sub'), kind: 'at', at: [4, 6], hp: 7, atk: 5, def: 2,
                feat: { id: 'fire-sack', name: tx('kurskBattle.units.kat2.feat.name'), kind: 'brace', def: 2, text: tx('kurskBattle.units.kat2.feat.text'), history: tx('kurskBattle.units.kat2.feat.history') } },
            { id: 'k1t', tag: tx('kurskBattle.units.k1t.tag'), side: 'red', name: tx('kurskBattle.units.k1t.name'), sub: tx('kurskBattle.units.k1t.sub'), kind: 'tank', at: [2, 2], hp: 10, atk: 6, def: 4, person: [tx('kurskBattle.units.k1t.person.0'), 'mikhail-katukov'],
                feat: { id: 'dug-in', name: tx('kurskBattle.units.k1t.feat.name'), kind: 'ambush', plus: 3, text: AMBUSH, history: tx('kurskBattle.units.k1t.feat.history') } },
            { id: 'k2t', tag: tx('kurskBattle.units.k2t.tag'), side: 'red', name: tx('kurskBattle.units.k2t.name'), sub: tx('kurskBattle.units.k2t.sub'), kind: 'tank', at: [2, 7], hp: 9, atk: 6, def: 3, need: 2 },
            { id: 'krs', tag: tx('kurskBattle.units.krs.tag'), pic: 'rocket', side: 'red', name: tx('kurskBattle.units.krs.name'), sub: tx('kurskBattle.units.krs.sub'), kind: 'rocket', at: [0, 4], hp: 6, atk: 5, def: 1,
                feat: { id: 'counter-prep', name: tx('kurskBattle.units.krs.feat.name'), kind: 'spoil', reach: 4, dmg: 1, text: tx('kurskBattle.units.krs.feat.text'), history: tx('kurskBattle.units.krs.feat.history') } },
            { id: 'khq', tag: tx('kurskBattle.units.khq.tag'), pic: 'hq', side: 'red', name: tx('kurskBattle.units.khq.name'), sub: tx('kurskBattle.units.khq.sub'), kind: 'hq', at: [0, 5], hp: 6, atk: 3, def: 3, person: [tx('kurskBattle.units.khq.person.0'), 'nikolai-vatutin'],
                feat: { id: 'shturmovik', name: tx('kurskBattle.units.khq.feat.name'), kind: 'sortie', atk: 4, by: tx('kurskBattle.units.khq.feat.by'), text: tx('kurskBattle.units.khq.feat.text'), history: tx('kurskBattle.units.khq.feat.history') } },
            { id: 'k5t', tag: tx('kurskBattle.units.k5t.tag'), side: 'red', name: tx('kurskBattle.units.k5t.name'), sub: tx('kurskBattle.units.k5t.sub'), kind: 'tank', at: [0, 8], hp: 11, atk: 6, def: 3, arrive: 4, person: [tx('kurskBattle.units.k5t.person.0'), 'pavel-rotmistrov'],
                feat: { id: 'close-in', name: tx('kurskBattle.units.k5t.feat.name'), kind: 'close', plus: 2, text: tx('kurskBattle.units.k5t.feat.text'), history: tx('kurskBattle.units.k5t.feat.history') } },
            { id: 'k5u', tag: tx('kurskBattle.units.k5u.tag'), side: 'red', name: tx('kurskBattle.units.k5u.name'), sub: tx('kurskBattle.units.k5u.sub'), kind: 'tank', at: [0, 9], hp: 9, atk: 6, def: 3, arrive: 4 },
            { id: 'k5g', tag: tx('kurskBattle.units.k5g.tag'), side: 'red', name: tx('kurskBattle.units.k5g.name'), sub: tx('kurskBattle.units.k5g.sub'), kind: 'inf', at: [0, 7], hp: 10, atk: 5, def: 3, arrive: 5, card: 'reserve', look: 'helmet' },
            { id: 'k3t', tag: tx('kurskBattle.units.k3t.tag'), side: 'red', name: tx('kurskBattle.units.k3t.name'), sub: tx('kurskBattle.units.k3t.sub'), kind: 'tank', at: [0, 3], hp: 9, atk: 6, def: 3, arrive: 2, card: 'tankarmy' },
            { id: 'gd', tag: tx('kurskBattle.units.gd.tag'), side: 'axis', name: tx('kurskBattle.units.gd.name'), sub: tx('kurskBattle.units.gd.sub'), kind: 'heavy', at: [6, 2], hp: 13, atk: 7, def: 4, role: 'push', aim: [0, 2] },
            { id: 'p11k', tag: tx('kurskBattle.units.p11k.tag'), side: 'axis', name: tx('kurskBattle.units.p11k.name'), sub: tx('kurskBattle.units.p11k.sub'), kind: 'tank', at: [6, 3], hp: 11, atk: 6, def: 3, role: 'push', aim: [0, 2] },
            { id: 'i332', tag: '332', side: 'axis', name: tx('kurskBattle.units.i332.name'), sub: tx('kurskBattle.units.i332.sub'), kind: 'inf', at: [5, 0], hp: 9, atk: 5, def: 3, role: 'push', aim: [0, 2] },
            // The 3rd Panzer Division, the 48th Panzer Corps' western wing beside Großdeutschland.
            { id: 'p3', tag: tx('kurskBattle.units.p3.tag'), side: 'axis', name: tx('kurskBattle.units.p3.name'), sub: tx('kurskBattle.units.p3.sub'), kind: 'tank', at: [6, 1], hp: 11, atk: 6, def: 3, role: 'push', aim: [0, 2], wake: 3 },
            { id: 'lah', tag: tx('kurskBattle.units.lah.tag'), side: 'axis', name: tx('kurskBattle.units.lah.name'), sub: tx('kurskBattle.units.lah.sub'), kind: 'heavy', at: [6, 6], hp: 13, atk: 8, def: 4, role: 'push', aim: [1, 8], gift: { id: 'tiger', name: tx('kurskBattle.units.lah.gift.name'), kind: 'snipe', range: 2, vs: ['tank'], plus: 2, who: [tx('kurskBattle.units.lah.gift.who.0'), 'michael-wittmann'],
                text: tx('kurskBattle.units.lah.gift.text'),
                history: tx('kurskBattle.units.lah.gift.history') } },
            { id: 'dr', tag: tx('kurskBattle.units.dr.tag'), side: 'axis', name: tx('kurskBattle.units.dr.name'), sub: tx('kurskBattle.units.dr.sub'), kind: 'tank', at: [6, 7], hp: 12, atk: 7, def: 3, role: 'push', aim: [1, 8], gift: { id: 'ss-corps', name: tx('kurskBattle.units.dr.gift.name'), kind: 'mutual', units: ['lah', 'dr', 'tk'], def: 1, who: [tx('kurskBattle.units.dr.gift.who.0'), 'paul-hausser'],
                text: tx('kurskBattle.units.dr.gift.text'),
                history: tx('kurskBattle.units.dr.gift.history') } },
            { id: 'tk', tag: tx('kurskBattle.units.tk.tag'), side: 'axis', name: tx('kurskBattle.units.tk.name'), sub: tx('kurskBattle.units.tk.sub'), kind: 'tank', at: [6, 8], hp: 12, atk: 7, def: 3, role: 'push', aim: [1, 8] },
            { id: 'i167', tag: '167', side: 'axis', name: tx('kurskBattle.units.i167.name'), sub: tx('kurskBattle.units.i167.sub'), kind: 'inf', at: [6, 5], hp: 9, atk: 5, def: 3, role: 'field', reach: 9 },
            { id: 'k3p', tag: tx('kurskBattle.units.k3p.tag'), side: 'axis', name: tx('kurskBattle.units.k3p.name'), sub: tx('kurskBattle.units.k3p.sub'), kind: 'tank', at: [6, 10], hp: 11, atk: 6, def: 3, role: 'push', aim: [1, 8], arrive: 3 },
        ],
        summary: tx('kurskBattle.summary'),
        brief: [
            tx('kurskBattle.brief.0'),
            tx('kurskBattle.brief.1'),
        ],
        mission: {
            result: [
                [tx('kurskBattle.mission.result.0.0'), tx('kurskBattle.mission.result.0.1')],
            ],
            arrive: [
                [tx('kurskBattle.mission.arrive.0.0'), tx('kurskBattle.mission.arrive.0.1')],
            ],
            board: [
                [tx('kurskBattle.mission.board.0.0'), tx('kurskBattle.mission.board.0.1')],
                [tx('kurskBattle.mission.board.1.0'), tx('kurskBattle.mission.board.1.1')],
            ],
        },
        history: tx('kurskBattle.history'),
    };

    // Bagration at Bobruisk, 24–29 June 1944: Rokossovsky's two blows. The
    // Berezina runs down column 4; Bobruisk and the road west lie on its
    // western bank, the German divisions in their trenches east of it.
    const bagrationBattle = {
        id: 'bagration', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'west', final: false, prisoners: true,
        pushNote: tx('bagrationBattle.pushNote'),
        scene: { picture: 'bagration' },
        title: tx('bagrationBattle.title'), date: tx('bagrationBattle.date'),
        settle: tx('bagrationBattle.settle'), board: tx('bagrationBattle.board'), enemyName: tx('bagrationBattle.enemyName'),
        huntNote: tx('bagrationBattle.huntNote'),
        legend: [['steppe', tx('bagrationBattle.legend.0.1')], ['forest', tx('bagrationBattle.legend.1.1')], ['marsh', tx('bagrationBattle.legend.2.1')], ['trench', tx('bagrationBattle.legend.3.1')], ['river', tx('bagrationBattle.legend.4.1')], ['bridge', tx('bagrationBattle.legend.5.1')], ['city', tx('bagrationBattle.legend.6.1')]],
        reward: { quick: 4, quickBy: 3, lostBy: -6, carry: { pressure: -2 } },
        supply: { player: [[1, 10], [3, 10], [7, 2]], enemy: [[3, 0], [0, 0]] },
        // Two roads out of the pocket (west, and the Minsk road north-west);
        // the divisions east of the river leave their trenches for Bobruisk
        // on turn 3, so the northern group has the bridge's eastern end to
        // shut before then.
        wings: [
            { id: 'w16s', name: tx('bagrationBattle.wings.w16s.name'), sub: tx('bagrationBattle.wings.w16s.sub'), kind: 'strike', hp: 4, atk: 4 },
        ],
        map: [
            '....~......',
            '....~..t...',
            '.f.K~..t...',
            '...KB..t...',
            '...K~..t...',
            '.mmm~.f....',
            '.mmm~......',
            '....~......',
        ],
        voices: [
            { when: 'feat:corduroy', unit: 'b65', who: [tx('bagrationBattle.voices.feat_corduroy.who.0'), 'pavel-batov'], text: tx('bagrationBattle.voices.feat_corduroy.text') },
            { when: 'start', unit: ['bhq', 'b9t'], who: [tx('bagrationBattle.voices.start.who.0'), 'konstantin-rokossovsky'], text: tx('bagrationBattle.voices.start.text'), with: 'b65' },
            // Bagration with one main blow (the fork's other answer): the southern
            // group is not on the board, so Rokossovsky does not send it through
            // the marsh (the owner, 2026-12-02: he said the same line either way).
            { when: 'start', unit: ['bhq', 'b9t'], without: 'b65', who: [tx('bagrationBattle.voices.start.who.0'), 'konstantin-rokossovsky'], text: tx('bagrationBattle.voices.start.text#2') },
            { when: 'start', unit: ['b134', 'b36'], by: 'agc', text: tx('bagrationBattle.voices.start.text#3') },
            { when: 'start', unit: ['b65', 'b1g'], who: [tx('bagrationBattle.voices.start.who.0#2'), 'pavel-batov'], text: tx('bagrationBattle.voices.start.text#4') },
            { when: 'cut', unit: ['b9t', 'b3a', 'b48'], face: 'red-soldier-43', text: tx('bagrationBattle.voices.cut.text') },
            { when: 'air', unit: ['b20p', 'b36', 'b134'], by: 'agc', text: tx('bagrationBattle.voices.air.text') },
            { when: 'goal', unit: ['b65', 'b1g', 'bkm', 'b9t'], face: 'red-soldier-43', text: tx('bagrationBattle.voices.goal.text') },
            { when: 'feat:two-blows', unit: 'bhq', who: [tx('bagrationBattle.voices.feat_two-blows.who.0'), 'konstantin-rokossovsky'], text: tx('bagrationBattle.voices.feat_two-blows.text') },
        ],
        goals: [{ at: [3, 3], name: tx('bagrationBattle.goals.0.name') }],
        towns: [[tx('bagrationBattle.towns.0.0'), 3, 3]],
        places: [[tx('bagrationBattle.places.0.0'), 6, 4], [tx('bagrationBattle.places.1.0'), 0, 0.6], [tx('bagrationBattle.places.2.0'), 1, 9.6], [tx('bagrationBattle.places.3.0'), 7, 2], [tx('bagrationBattle.places.4.0'), 5, 2]],
        turnLimit: 7,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('bagrationBattle.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('bagrationBattle.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            m: { name: tx('bagrationBattle.terrain.m.name'), cost: 2, def: 0, cls: 'marsh' },
            t: { name: tx('bagrationBattle.terrain.t.name'), cost: 2, def: 2, fort: 'drut', cls: 'trench' },
            '~': { name: tx('bagrationBattle.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            B: { name: tx('bagrationBattle.terrain.B.name'), cost: 1, def: 0, span: true, cls: 'bridge' },
            K: { name: tx('bagrationBattle.terrain.K.name'), cost: 1, def: 3, cls: 'city' },
        },
        units: [
            { id: 'b3a', tag: tx('bagrationBattle.units.b3a.tag'), side: 'red', name: tx('bagrationBattle.units.b3a.name'), sub: tx('bagrationBattle.units.b3a.sub'), kind: 'inf', at: [1, 9], hp: 10, atk: 6, def: 3, lead: true, look: 'helmet' },
            { id: 'b48', tag: tx('bagrationBattle.units.b48.tag'), side: 'red', name: tx('bagrationBattle.units.b48.name'), sub: tx('bagrationBattle.units.b48.sub'), kind: 'inf', at: [3, 9], hp: 10, atk: 5, def: 3, look: 'helmet' },
            { id: 'b9t', tag: tx('bagrationBattle.units.b9t.tag'), side: 'red', name: tx('bagrationBattle.units.b9t.name'), sub: tx('bagrationBattle.units.b9t.sub'), kind: 'tank', at: [0, 9], hp: 10, atk: 6, def: 3 },
            { id: 'bart', tag: tx('bagrationBattle.units.bart.tag'), side: 'red', name: tx('bagrationBattle.units.bart.name'), sub: tx('bagrationBattle.units.bart.sub'), kind: 'art', at: [2, 9], hp: 7, atk: 6, def: 1,
                feat: { id: 'double-barrage', name: tx('bagrationBattle.units.bart.feat.name'), kind: 'creep', reach: 3, text: tx('bagrationBattle.units.bart.feat.text'), history: tx('bagrationBattle.units.bart.feat.history') } },
            // His feat only where the two blows were chosen (the fork of the season): with one main blow the staff has no feat.
            { id: 'bhq', tag: tx('bagrationBattle.units.bhq.tag'), pic: 'hq', side: 'red', name: tx('bagrationBattle.units.bhq.name'), sub: tx('bagrationBattle.units.bhq.sub'), kind: 'hq', at: [2, 10], hp: 6, atk: 3, def: 3, person: [tx('bagrationBattle.units.bhq.person.0'), 'konstantin-rokossovsky'],
                feat: { id: 'two-blows', name: tx('bagrationBattle.units.bhq.feat.name'), kind: 'twin', dmg: 5, by: tx('bagrationBattle.units.bhq.feat.by'), text: tx('bagrationBattle.units.bhq.feat.text') + HQ_RESTS, history: tx('bagrationBattle.units.bhq.feat.history'), flag: 'twoBlows', plus: 3, blows: 2 } },
            { id: 'b65', tag: tx('bagrationBattle.units.b65.tag'), side: 'red', name: tx('bagrationBattle.units.b65.name'), sub: tx('bagrationBattle.units.b65.sub'), kind: 'inf', at: [7, 2], hp: 10, atk: 6, def: 3, flag: 'twoBlows', look: 'helmet', person: [tx('bagrationBattle.units.b65.person.0'), 'pavel-batov'],
                feat: { id: 'corduroy', name: tx('bagrationBattle.units.b65.feat.name'), kind: 'trail', text: tx('bagrationBattle.units.b65.feat.text'), history: tx('bagrationBattle.units.b65.feat.history') } },
            { id: 'b1g', tag: tx('bagrationBattle.units.b1g.tag'), side: 'red', name: tx('bagrationBattle.units.b1g.name'), sub: tx('bagrationBattle.units.b1g.sub'), kind: 'tank', at: [7, 1], hp: 10, atk: 6, def: 3, flag: 'twoBlows' },
            { id: 'b28', tag: tx('bagrationBattle.units.b28.tag'), side: 'red', name: tx('bagrationBattle.units.b28.name'), sub: tx('bagrationBattle.units.b28.sub'), kind: 'inf', at: [7, 3], hp: 10, atk: 5, def: 3, flag: 'twoBlows', need: -2, look: 'helmet' },
            // The one-blow road (「로가초프 한 곳에 모은다」): the
            // south still pins the enemy with the 28th Army's secondary attack,
            // and the 1st Guards Tank Corps comes through the marsh a day late;
            // no 65th Army, no Pliev. Without anything west of the Berezina the
            // city could not be taken at all (the strong player lost every game).
            { id: 'b28s', tag: tx('bagrationBattle.units.b28s.tag'), side: 'red', name: tx('bagrationBattle.units.b28s.name'), sub: tx('bagrationBattle.units.b28s.sub'), kind: 'inf', at: [7, 3], hp: 10, atk: 5, def: 3, flag: 'choice:one', look: 'helmet' },
            { id: 'b1gs', tag: tx('bagrationBattle.units.b1gs.tag'), side: 'red', name: tx('bagrationBattle.units.b1gs.name'), sub: tx('bagrationBattle.units.b1gs.sub'), kind: 'tank', at: [7, 1], hp: 10, atk: 6, def: 3, arrive: 2, flag: 'choice:one' },
            { id: 'bkm', tag: tx('bagrationBattle.units.bkm.tag'), side: 'red', name: tx('bagrationBattle.units.bkm.name'), sub: tx('bagrationBattle.units.bkm.sub'), kind: 'dragoon', at: [7, 0], hp: 9, atk: 5, def: 2, flag: 'twoBlows', need: 3 },
            // Krivoshein's 1st Mechanised Corps was half of Pliev's group, in the south (not with the northern group, where the
            // 9th Tank Corps was the only armour). An armoured corps more in the south took the ordinary player from 53% to 98%:
            // it comes on turn 3 behind the 28th Army, and the Germans stand as they stood (the 36th Division south-west of the
            // city with its XXXXI Panzer Corps, the army's reserve 707th Security Division on the western road).
            { id: 'b2t', tag: tx('bagrationBattle.units.b2t.tag'), side: 'red', name: tx('bagrationBattle.units.b2t.name'), sub: tx('bagrationBattle.units.b2t.sub'), kind: 'tank', at: [7, 3], hp: 9, atk: 6, def: 3, card: 'tankarmy', flag: 'twoBlows', arrive: 3 },
            // One main blow: the armour is all at Rogachev, as the board had it before.
            { id: 'b2tn', tag: tx('bagrationBattle.units.b2t.tag'), side: 'red', name: tx('bagrationBattle.units.b2t.name'), sub: tx('bagrationBattle.units.b2tn.sub'), kind: 'tank', at: [0, 10], hp: 9, atk: 6, def: 3, card: 'tankarmy', noFlag: 'twoBlows' },
            { id: 'bres', tag: tx('bagrationBattle.units.bres.tag'), side: 'red', name: tx('bagrationBattle.units.bres.name'), sub: tx('bagrationBattle.units.bres.sub'), kind: 'inf', at: [4, 10], hp: 10, atk: 5, def: 3, card: 'reserve', look: 'helmet' },
            { id: 'b134', tag: '134', side: 'axis', name: tx('bagrationBattle.units.b134.name'), sub: tx('bagrationBattle.units.b134.sub'), kind: 'inf', at: [1, 7], hp: 10, atk: 6, def: 3, role: 'push', reach: 1, aim: [3, 3], wake: 3 },
            { id: 'b296', tag: '296', side: 'axis', name: tx('bagrationBattle.units.b296.name'), sub: tx('bagrationBattle.units.b296.sub'), kind: 'inf', at: [2, 7], hp: 10, atk: 6, def: 3, role: 'push', reach: 1, aim: [3, 3], wake: 3 },
            { id: 'b6', tag: '6', side: 'axis', name: tx('bagrationBattle.units.b6.name'), sub: tx('bagrationBattle.units.b6.sub'), kind: 'inf', at: [3, 7], hp: 10, atk: 6, def: 3, role: 'push', reach: 1, aim: [3, 3], wake: 3 },
            { id: 'b36', tag: '36', side: 'axis', name: tx('bagrationBattle.units.b36.name'), sub: tx('bagrationBattle.units.b36.sub'), kind: 'inf', at: [5, 0], hp: 10, atk: 6, def: 3, role: 'field', reach: 1, flag: 'twoBlows' },
            // With one main blow at Rogachev nothing threatens the south: the 36th stands east of the river with the rest
            // and the army's reserve is not on the western road (with them where two blows put them, the strong player lost every game).
            { id: 'b36e', tag: '36', side: 'axis', name: tx('bagrationBattle.units.b36.name'), sub: tx('bagrationBattle.units.b36e.sub'), kind: 'inf', at: [4, 7], hp: 10, atk: 6, def: 3, role: 'push', reach: 1, aim: [3, 3], wake: 3, noFlag: 'twoBlows' },
            { id: 'b20p', tag: tx('bagrationBattle.units.b20p.tag'), side: 'axis', name: tx('bagrationBattle.units.b20p.name'), sub: tx('bagrationBattle.units.b20p.sub'), kind: 'tank', at: [3, 5], hp: 12, atk: 7, def: 3, role: 'field', reach: 9, wake: 2 },
            { id: 'bgar', tag: tx('bagrationBattle.units.bgar.tag'), side: 'axis', name: tx('bagrationBattle.units.bgar.name'), sub: tx('bagrationBattle.units.bgar.sub'), kind: 'garrison', at: [3, 3], hp: 13, atk: 6, def: 4, role: 'field', reach: 0, person: [tx('bagrationBattle.units.bgar.person.0'), 'adolf-hamann'], gift: { id: 'fester-platz', name: tx('bagrationBattle.units.bgar.gift.name'), kind: 'fortress', cut: 1, who: [tx('bagrationBattle.units.bgar.gift.who.0'), 'adolf-hamann'],
            text: tx('bagrationBattle.units.bgar.gift.text'),
            history: tx('bagrationBattle.units.bgar.gift.history') } },
            { id: 'b35', tag: '35', side: 'axis', name: tx('bagrationBattle.units.b35.name'), sub: tx('bagrationBattle.units.b35.sub'), kind: 'inf', at: [4, 3], hp: 9, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'b12p', tag: tx('bagrationBattle.units.b12p.tag'), side: 'axis', name: tx('bagrationBattle.units.b12p.name'), sub: tx('bagrationBattle.units.b12p.sub'), kind: 'tank', at: [1, 0], hp: 11, atk: 7, def: 3, role: 'field', reach: 9, arrive: 4 },
            { id: 'b45', tag: '45', side: 'axis', name: tx('bagrationBattle.units.b45.name'), sub: tx('bagrationBattle.units.b45.sub'), kind: 'inf', at: [0, 7], hp: 10, atk: 6, def: 3, role: 'push', reach: 1, aim: [3, 3], wake: 3 },
            { id: 'b707', tag: '707', side: 'axis', name: tx('bagrationBattle.units.b707.name'), sub: tx('bagrationBattle.units.b707.sub'), kind: 'inf', at: [3, 0], hp: 8, atk: 4, def: 2, role: 'field', reach: 1, flag: 'twoBlows' },
            { id: 'b129', tag: '129', side: 'axis', name: tx('bagrationBattle.units.b129.name'), sub: tx('bagrationBattle.units.b129.sub'), kind: 'inf', at: [4, 1], hp: 9, atk: 6, def: 3, role: 'field', reach: 3 },
        ],
        summary: tx('bagrationBattle.summary'),
        brief: [
            tx('bagrationBattle.brief.0'),
            tx('bagrationBattle.brief.1'),
        ],
        mission: {
            result: [
                [tx('bagrationBattle.mission.result.0.0'), tx('bagrationBattle.mission.result.0.1')],
                [tx('bagrationBattle.mission.result.1.0'), tx('bagrationBattle.mission.result.1.1')],
            ],
            arrive: [
                [tx('bagrationBattle.mission.arrive.0.0'), tx('bagrationBattle.mission.arrive.0.1')],
                [tx('bagrationBattle.mission.arrive.1.0'), tx('bagrationBattle.mission.arrive.1.1')],
                [tx('bagrationBattle.mission.arrive.2.0'), tx('bagrationBattle.mission.arrive.2.1')],
            ],
            board: [
                [tx('bagrationBattle.mission.board.0.0'), tx('bagrationBattle.mission.board.0.1')],
                [tx('bagrationBattle.mission.board.1.0'), tx('bagrationBattle.mission.board.1.1')],
                [tx('bagrationBattle.mission.board.2.0'), tx('bagrationBattle.mission.board.2.1')],
            ],
        },
        history: tx('bagrationBattle.history'),
    };

    // Berlin, 16 April–2 May 1945: the Seelow Heights, the city, the
    // Reichstag. The Oder bridgehead is the right edge; Konev comes from
    // the south-east.
    const berlinBattle = {
        id: 'berlin', sides: SIDES, kinds: ARMS, ground: 'spring', front: 'west', final: true, prisoners: true,
        scene: { picture: 'berlin' },
        title: tx('berlinBattle.title'), date: tx('berlinBattle.date'),
        settle: tx('berlinBattle.settle'), open: tx('berlinBattle.open'), board: tx('berlinBattle.board'), enemyName: tx('berlinBattle.enemyName'),
        huntNote: tx('berlinBattle.huntNote'),
        legend: [['steppe', tx('berlinBattle.legend.0.1')], ['forest', tx('berlinBattle.legend.1.1')], ['heights', tx('berlinBattle.legend.2.1')], ['city', tx('berlinBattle.legend.3.1')], ['kremlin', tx('berlinBattle.legend.4.1')], ['canal', tx('berlinBattle.legend.5.1')], ['marsh', tx('berlinBattle.legend.6.1')], ['bridge', tx('berlinBattle.legend.7.1')]],
        supply: { player: [[2, 11], [4, 11], [8, 11]], enemy: [[2, 0], [4, 0]] },
        wings: [
            { id: 'w16b', name: tx('berlinBattle.wings.w16b.name'), sub: tx('berlinBattle.wings.w16b.sub'), kind: 'strike', hp: 5, atk: 4, ace: { id: 'kozhedub', name: tx('berlinBattle.wings.w16b.ace.name'), kind: 'again', who: [tx('berlinBattle.wings.w16b.ace.who.0'), 'ivan-kozhedub'],
                text: tx('berlinBattle.wings.w16b.ace.text'),
                history: tx('berlinBattle.wings.w16b.ace.history') } },
            { id: 'w2b', name: tx('berlinBattle.wings.w2b.name'), sub: tx('berlinBattle.wings.w2b.sub'), kind: 'strike', hp: 3, atk: 4, ace: { id: 'pokryshkin', name: tx('berlinBattle.wings.w2b.ace.name'), kind: 'low', who: [tx('berlinBattle.wings.w2b.ace.who.0'), 'alexander-pokryshkin'],
                text: tx('berlinBattle.wings.w2b.ace.text'),
                history: tx('berlinBattle.wings.w2b.ace.history') } },
        ],
        map: [
            '..CCC...hm..',
            '.C~B~C..hm..',
            '.CCRCC..hm..',
            '.CCCCC..hm..',
            '.CCCCC..hm..',
            '..CCC...hm..',
            '..www...f...',
            '....f.......',
            '............',
        ],
        voices: [
            { when: 'feat:with-assault-groups', unit: 'e1t', who: [tx('berlinBattle.voices.feat_with-assault-groups.who.0'), 'mikhail-katukov'], text: tx('berlinBattle.voices.feat_with-assault-groups.text') },
            { when: 'feat:turn-north', unit: 'e3t', who: [tx('berlinBattle.voices.feat_turn-north.who.0'), 'pavel-rybalko'], text: tx('berlinBattle.voices.feat_turn-north.text') },
            { when: 'start', unit: ['ehq', 'e8g'], who: [tx('berlinBattle.voices.start.who.0'), 'zhukov'], text: tx('berlinBattle.voices.start.text') },
            { when: 'start', unit: ['z9a', 'z9b'], by: 'agc', who: [tx('berlinBattle.voices.start.who.0#2'), 'gotthard-heinrici'], text: tx('berlinBattle.voices.start.text#2') },
            { when: 'start', unit: ['e3t', 'e4t'], who: [tx('berlinBattle.voices.start.who.0#3'), 'ivan-konev'], text: tx('berlinBattle.voices.start.text#3') },
            { when: 'turned:seelow', unit: ['e8g', 'e5s', 'e1t'], face: 'red-soldier-45', text: tx('berlinBattle.voices.turned_seelow.text') },
            { when: 'turn:6', unit: ['zwk'], by: 'agc', text: tx('berlinBattle.voices.turn_6.text') },
            { when: 'feat:banner', unit: 'e3s', face: 'red-soldier-45', text: tx('berlinBattle.voices.feat_banner.text') },
            { when: 'goal', unit: ['e3s', 'e8g', 'e5s', 'e3t'], face: 'red-soldier-45', text: tx('berlinBattle.voices.goal.text') },
            { when: 'feat:tank-armies-in', unit: 'ehq', who: [tx('berlinBattle.voices.feat_tank-armies-in.who.0'), 'zhukov'], text: tx('berlinBattle.voices.feat_tank-armies-in.text') },
            { when: 'feat:storm-groups', unit: 'e8g', who: [tx('berlinBattle.voices.feat_storm-groups.who.0'), 'chuikov'], text: tx('berlinBattle.voices.feat_storm-groups.text') },
        ],
        goals: [{ at: [2, 3], name: tx('berlinBattle.goals.0.name') }],
        towns: [],
        places: [[tx('berlinBattle.places.0.0'), 2, 3], [tx('berlinBattle.places.1.0'), 0, 8], [tx('berlinBattle.places.2.0'), 3, 10.6], [tx('berlinBattle.places.3.0'), 6, 3], [tx('berlinBattle.places.4.0'), 5, 0.4], [tx('berlinBattle.places.5.0'), 8, 10.4], [tx('berlinBattle.places.6.0'), 1, 3]],
        turnLimit: 9, par: 7,
        lines: { seelow: { name: tx('berlinBattle.lines.seelow.name'), rear: { rows: [0, 5], cols: [6, 7] }, label: [4, 6.5], fallback: [3, 5] } },
        sectors: {},
        terrain: {
            '.': { name: tx('berlinBattle.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('berlinBattle.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            h: { name: tx('berlinBattle.terrain.h.name'), cost: 2, def: 3, fort: 'seelow', cls: 'heights' },
            C: { name: tx('berlinBattle.terrain.C.name'), cost: 2, def: 2, cls: 'city' },
            R: { name: tx('berlinBattle.terrain.R.name'), cost: 2, def: 3, fort: 'reichstag', cls: 'kremlin' },
            w: { name: tx('berlinBattle.terrain.w.name'), cost: 2, def: 0, cls: 'canal' },
            // The Oderbruch between the bridgehead and the heights, flooded by the thaw and the released reservoir.
            m: { name: tx('berlinBattle.terrain.m.name'), cost: 2, def: 0, cls: 'marsh' },
            // The Spree bend north of the Reichstag and the Moltke Bridge, the 3rd Shock Army's way in from Moabit (28–29 April).
            // Crossable like the canal: shut to the armies it left the ordinary player 29% (72% before).
            '~': { name: tx('berlinBattle.terrain.wave.name'), cost: 2, def: 0, cls: 'canal' },
            B: { name: tx('berlinBattle.terrain.B.name'), cost: 1, def: 0, cls: 'bridge' },
        },
        units: [
            { id: 'e8g', tag: tx('berlinBattle.units.e8g.tag'), side: 'red', name: tx('berlinBattle.units.e8g.name'), sub: tx('berlinBattle.units.e8g.sub'), kind: 'inf', at: [2, 10], hp: 11, atk: 6, def: 3, lead: true, look: 'helmet', person: [tx('berlinBattle.units.e8g.person.0'), 'chuikov'],
                feat: { id: 'storm-groups', name: tx('berlinBattle.units.e8g.feat.name'), kind: 'assault', after: 2, plus: 2, text: tx('berlinBattle.units.e8g.feat.text'), history: tx('berlinBattle.units.e8g.feat.history') } },
            { id: 'e5s', tag: tx('berlinBattle.units.e5s.tag'), side: 'red', name: tx('berlinBattle.units.e5s.name'), sub: tx('berlinBattle.units.e5s.sub'), kind: 'inf', at: [1, 10], hp: 10, atk: 6, def: 3, look: 'helmet' },
            { id: 'e3s', tag: tx('berlinBattle.units.e3s.tag'), side: 'red', name: tx('berlinBattle.units.e3s.name'), sub: tx('berlinBattle.units.e3s.sub'), kind: 'inf', at: [0, 10], hp: 10, atk: 6, def: 3, look: 'helmet',
                feat: { id: 'banner', name: tx('berlinBattle.units.e3s.feat.name'), kind: 'strike', plus: 4, text: tx('berlinBattle.units.e3s.feat.text'), history: tx('berlinBattle.units.e3s.feat.history') } },
            { id: 'e1t', tag: tx('berlinBattle.units.e1t.tag'), side: 'red', name: tx('berlinBattle.units.e1t.name'), sub: tx('berlinBattle.units.e1t.sub'), kind: 'tank', at: [3, 10], hp: 10, atk: 6, def: 3, person: [tx('berlinBattle.units.e1t.person.0'), 'mikhail-katukov'],
                feat: { id: 'with-assault-groups', name: tx('berlinBattle.units.e1t.feat.name'), kind: 'strike', plus: 1, text: tx('berlinBattle.units.e1t.feat.text'), history: tx('berlinBattle.units.e1t.feat.history') } },
            { id: 'e2t', tag: tx('berlinBattle.units.e2t.tag'), side: 'red', name: tx('berlinBattle.units.e2t.name'), sub: tx('berlinBattle.units.e2t.sub'), kind: 'tank', at: [0, 11], hp: 10, atk: 6, def: 3, need: 2 },
            { id: 'ea1', tag: tx('berlinBattle.units.ea1.tag'), side: 'red', name: tx('berlinBattle.units.ea1.name'), sub: tx('berlinBattle.units.ea1.sub'), kind: 'art', at: [1, 11], hp: 7, atk: 6, def: 1 },
            { id: 'ea2', tag: tx('berlinBattle.units.ea2.tag'), side: 'red', name: tx('berlinBattle.units.ea2.name'), sub: tx('berlinBattle.units.ea2.sub'), kind: 'art', at: [4, 10], hp: 7, atk: 6, def: 1 },
            { id: 'ers', tag: tx('berlinBattle.units.ers.tag'), pic: 'rocket', side: 'red', name: tx('berlinBattle.units.ers.name'), sub: tx('berlinBattle.units.ers.sub'), kind: 'rocket', at: [3, 11], hp: 6, atk: 5, def: 1,
                feat: { id: 'last-salvo', name: tx('berlinBattle.units.ers.feat.name'), kind: 'barrage', plus: 3, text: tx('berlinBattle.units.ers.feat.text'), history: tx('berlinBattle.units.ers.feat.history') } },
            { id: 'ehq', tag: tx('berlinBattle.units.ehq.tag'), pic: 'hq', side: 'red', name: tx('berlinBattle.units.ehq.name'), sub: tx('berlinBattle.units.ehq.sub'), kind: 'hq', at: [2, 11], hp: 6, atk: 3, def: 3, person: [tx('berlinBattle.units.ehq.person.0'), 'zhukov'],
                feat: { id: 'tank-armies-in', name: tx('berlinBattle.units.ehq.feat.name'), kind: 'drive', plus: 2, text: DRIVE, history: tx('berlinBattle.units.ehq.feat.history'), cost: 1 } },
            { id: 'epl', tag: tx('berlinBattle.units.epl.tag'), side: 'red', name: tx('berlinBattle.units.epl.name'), sub: tx('berlinBattle.units.epl.sub'), kind: 'inf', at: [0, 9], hp: 9, atk: 5, def: 3, need: 4 },
            // Perkhorovich's 47th Army, north of the 3rd Shock: the bridgehead's northern wing, later round the city to Ketzin.
            { id: 'e47', tag: tx('berlinBattle.units.e47.tag'), side: 'red', name: tx('berlinBattle.units.e47.name'), sub: tx('berlinBattle.units.e47.sub'), kind: 'inf', at: [0, 11], hp: 10, atk: 5, def: 3, need: 0, arrive: 2, look: 'helmet' },
            // The Poles stood on the northern wing; south of the highway it was Kolpakchi's 69th Army.
            { id: 'e69', tag: tx('berlinBattle.units.e69.tag'), side: 'red', name: tx('berlinBattle.units.e69.name'), sub: tx('berlinBattle.units.e69.sub'), kind: 'inf', at: [5, 10], hp: 10, atk: 5, def: 3, need: 4, look: 'helmet' },
            { id: 'e3t', tag: tx('berlinBattle.units.e3t.tag'), side: 'red', name: tx('berlinBattle.units.e3t.name'), sub: tx('berlinBattle.units.e3t.sub'), kind: 'tank', at: [8, 10], hp: 10, atk: 6, def: 3, need: 1, person: [tx('berlinBattle.units.e3t.person.0'), 'pavel-rybalko'],
                feat: { id: 'turn-north', name: tx('berlinBattle.units.e3t.feat.name'), kind: 'charge', plus: 3, text: tx('berlinBattle.units.e3t.feat.text'), history: tx('berlinBattle.units.e3t.feat.history') } },
            { id: 'e4t', tag: tx('berlinBattle.units.e4t.tag'), side: 'red', name: tx('berlinBattle.units.e4t.name'), sub: tx('berlinBattle.units.e4t.sub'), kind: 'tank', at: [8, 11], hp: 10, atk: 6, def: 3, card: 'tankarmy' },
            { id: 'e28', tag: tx('berlinBattle.units.e28.tag'), side: 'red', name: tx('berlinBattle.units.e28.name'), sub: tx('berlinBattle.units.e28.sub'), kind: 'inf', at: [7, 11], hp: 10, atk: 5, def: 3, card: 'reserve', look: 'helmet' },
            { id: 'z9a', tag: tx('berlinBattle.units.z9a.tag'), side: 'axis', name: tx('berlinBattle.units.z9a.name'), sub: tx('berlinBattle.units.z9a.sub'), kind: 'inf', at: [1, 8], hp: 11, atk: 5, def: 3, role: 'wall', line: 'seelow' },
            { id: 'z9b', tag: tx('berlinBattle.units.z9b.tag'), side: 'axis', name: tx('berlinBattle.units.z9b.name'), sub: tx('berlinBattle.units.z9b.sub'), kind: 'inf', at: [2, 8], hp: 11, atk: 5, def: 3, role: 'wall', line: 'seelow' },
            { id: 'z9c', tag: tx('berlinBattle.units.z9c.tag'), side: 'axis', name: tx('berlinBattle.units.z9c.name'), sub: tx('berlinBattle.units.z9c.sub'), kind: 'inf', at: [3, 8], hp: 9, atk: 5, def: 3, role: 'wall', line: 'seelow' },
            { id: 'z9d', tag: tx('berlinBattle.units.z9d.tag'), side: 'axis', name: tx('berlinBattle.units.z9d.name'), sub: tx('berlinBattle.units.z9d.sub'), kind: 'inf', at: [4, 8], hp: 11, atk: 5, def: 3, role: 'wall', line: 'seelow' },
            { id: 'zpz', tag: tx('berlinBattle.units.zpz.tag'), side: 'axis', name: tx('berlinBattle.units.zpz.name'), sub: tx('berlinBattle.units.zpz.sub'), kind: 'tank', at: [2, 6], hp: 11, atk: 6, def: 3, role: 'field', reach: 4, person: [tx('berlinBattle.units.zpz.person.0'), 'helmuth-weidling'], gift: { id: 'weidling', name: tx('berlinBattle.units.zpz.gift.name'), kind: 'fallback', to: [2, 3], who: [tx('berlinBattle.units.zpz.gift.who.0'), 'helmuth-weidling'],
                text: tx('berlinBattle.units.zpz.gift.text'),
                history: tx('berlinBattle.units.zpz.gift.history') } },
            { id: 'zss', tag: tx('berlinBattle.units.zss.tag'), side: 'axis', name: tx('berlinBattle.units.zss.name'), sub: tx('berlinBattle.units.zss.sub'), kind: 'inf', at: [3, 5], hp: 11, atk: 6, def: 3, role: 'field', reach: 3 },
            { id: 'zv1', tag: tx('berlinBattle.units.zv1.tag'), side: 'axis', name: tx('berlinBattle.units.zv1.name'), sub: tx('berlinBattle.units.zv1.sub'), kind: 'garrison', at: [1, 5], hp: 6, atk: 3, def: 2, role: 'field', reach: 2 },
            { id: 'zv2', tag: tx('berlinBattle.units.zv2.tag'), side: 'axis', name: tx('berlinBattle.units.zv2.name'), sub: tx('berlinBattle.units.zv2.sub'), kind: 'garrison', at: [5, 3], hp: 6, atk: 3, def: 2, role: 'field', reach: 2 },
            { id: 'zv3', tag: tx('berlinBattle.units.zv3.tag'), side: 'axis', name: tx('berlinBattle.units.zv3.name'), sub: tx('berlinBattle.units.zv3.sub'), kind: 'at', at: [4, 4], hp: 5, atk: 4, def: 2, role: 'field', reach: 2 },
            { id: 'zfl', tag: tx('berlinBattle.units.zfl.tag'), side: 'axis', name: tx('berlinBattle.units.zfl.name'), sub: tx('berlinBattle.units.zfl.sub'), kind: 'turret', at: [2, 2], hp: 9, atk: 6, def: 3, role: 'field', reach: 0 },
            { id: 'zrt', tag: tx('berlinBattle.units.zrt.tag'), side: 'axis', name: tx('berlinBattle.units.zrt.name'), sub: tx('berlinBattle.units.zrt.sub'), kind: 'garrison', at: [2, 3], hp: 12, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'zmk', tag: tx('berlinBattle.units.zmk.tag'), side: 'axis', name: tx('berlinBattle.units.zmk.name'), sub: tx('berlinBattle.units.zmk.sub'), kind: 'garrison', at: [3, 3], hp: 9, atk: 5, def: 3, role: 'field', reach: 2, person: [tx('berlinBattle.units.zmk.person.0'), 'wilhelm-mohnke'], gift: { id: 'mohnke', name: tx('berlinBattle.units.zmk.gift.name'), kind: 'fanatic', who: [tx('berlinBattle.units.zmk.gift.who.0'), 'wilhelm-mohnke'],
                text: tx('berlinBattle.units.zmk.gift.text'),
                history: tx('berlinBattle.units.zmk.gift.history') } },
            { id: 'zwk', tag: tx('berlinBattle.units.zwk.tag'), side: 'axis', name: tx('berlinBattle.units.zwk.name'), sub: tx('berlinBattle.units.zwk.sub'), kind: 'inf', at: [5, 0], hp: 9, atk: 5, def: 3, role: 'field', reach: 9, arrive: 6 },
        ],
        summary: tx('berlinBattle.summary'),
        brief: [
            tx('berlinBattle.brief.0'),
            tx('berlinBattle.brief.1'),
        ],
        mission: {
            arrive: [
                [tx('berlinBattle.mission.arrive.0.0'), tx('berlinBattle.mission.arrive.0.1')],
            ],
            board: [
                [tx('berlinBattle.mission.board.0.0'), tx('berlinBattle.mission.board.0.1')],
                [tx('berlinBattle.mission.board.1.0'), tx('berlinBattle.mission.board.1.1')],
                [tx('berlinBattle.mission.board.2.0'), tx('berlinBattle.mission.board.2.1')],
                [tx('berlinBattle.mission.board.3.0'), tx('berlinBattle.mission.board.3.1')],
            ],
        },
        history: tx('berlinBattle.history'),
    };

    // Kiev, 3–6 November 1943: the 1st Ukrainian Front breaks
    // out of the Lyutezh bridgehead north of the city. Its supply comes over
    // two crossings of the Dnieper (column 8); the Germans' comes from the
    // Zhitomir road in the west and the Vasylkiv road in the south, so the
    // garrison is pocketed only with both shut.
    const kievBattle = {
        id: 'kiev', sides: SIDES, kinds: ARMS, ground: 'autumn', front: 'southwest', final: false, prisoners: true,
        scene: { picture: 'dnieper' },
        title: tx('kievBattle.title'), date: tx('kievBattle.date'),
        settle: tx('kievBattle.settle'), board: tx('kievBattle.board'), enemyName: tx('kievBattle.enemyName'),
        legend: [['steppe', tx('kievBattle.legend.0.1')], ['forest', tx('kievBattle.legend.1.1')], ['trench', tx('kievBattle.legend.2.1')], ['river', tx('kievBattle.legend.3.1')], ['pontoon', tx('kievBattle.legend.4.1')], ['crossing', tx('kievBattle.legend.5.1')], ['town', tx('kievBattle.legend.6.1')], ['city', tx('kievBattle.legend.7.1')]],
        reward: { quick: 5, quickBy: 3, lostBy: -6 },
        supply: { player: [[0, 11], [1, 11], [2, 11]], enemy: [[5, 0], [8, 6]] },
        map: [
            '....ft..~...',
            '...fft..p...',
            '....ft..x...',
            '....fftt~...',
            '.....ff.~...',
            '....S.KK~...',
            '......KK~...',
            '........~...',
            '........~...',
        ],
        voices: [
            { when: 'feat:headlights-sirens', unit: 'k6g', who: [tx('kievBattle.voices.feat_headlights-sirens.who.0'), 'pavel-rybalko'], text: tx('kievBattle.voices.feat_headlights-sirens.text') },
            { when: 'start', unit: ['khq2', 'k50'], who: [tx('kievBattle.voices.start.who.0'), 'nikolai-vatutin'], text: tx('kievBattle.voices.start.text') },
            { when: 'start', unit: ['k6g', 'k7g'], who: [tx('kievBattle.voices.start.who.0#2'), 'pavel-rybalko'], text: tx('kievBattle.voices.start.text#2') },
            { when: 'start', unit: ['k82', 'kgar'], by: 'ags', who: [tx('kievBattle.voices.start.who.0#3'), 'erich-von-manstein'], text: tx('kievBattle.voices.start.text#3') },
            { when: 'cut', unit: ['k6g', 'k7g', 'k1c', 'k50'], face: 'red-soldier-43', text: tx('kievBattle.voices.cut.text') },
            { when: 'surrender', unit: ['k50', 'k51', 'kcz'], face: 'red-soldier-43', text: tx('kievBattle.voices.surrender.text') },
            { when: 'goal', unit: ['kcz', 'k51', 'k50', 'k5g'], face: 'red-soldier-43', text: tx('kievBattle.voices.goal.text') },
            { when: 'feat:regroup', unit: 'khq2', who: [tx('kievBattle.voices.feat_regroup.who.0'), 'nikolai-vatutin'], text: tx('kievBattle.voices.feat_regroup.text') },
        ],
        goals: [{ at: [6, 7], name: tx('kievBattle.goals.0.name') }],
        towns: [[tx('kievBattle.towns.0.0'), 6, 7], [tx('kievBattle.towns.1.0'), 5, 4]],
        places: [[tx('kievBattle.places.0.0'), 8, 9.4], [tx('kievBattle.places.1.0'), 5, 0.6], [tx('kievBattle.places.2.0'), 8, 5.4], [tx('kievBattle.places.3.0'), 4, 5]],
        areas: [{ name: tx('kievBattle.areas.0.name'), tiles: [[0, 6], [0, 7], [1, 6], [1, 7], [2, 6], [2, 7]] }],
        turnLimit: 7,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('kievBattle.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('kievBattle.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            t: { name: tx('kievBattle.terrain.t.name'), cost: 2, def: 2, fort: 'lyutezh', cls: 'trench' },
            '~': { name: tx('kievBattle.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            p: { name: tx('kievBattle.terrain.p.name'), cost: 2, def: -1, cls: 'pontoon' },
            x: { name: tx('kievBattle.terrain.x.name'), cost: 3, def: -1, cls: 'crossing' },
            S: { name: tx('kievBattle.terrain.S.name'), cost: 1, def: 1, cls: 'town' },
            K: { name: tx('kievBattle.terrain.K.name'), cost: 1, def: 2, cls: 'city' },
        },
        wings: [
            { id: 'w2s', name: tx('kievBattle.wings.w2s.name'), sub: tx('kievBattle.wings.w2s.sub'), kind: 'strike', hp: 3, atk: 4, card: 'airarmy' },
        ],
        units: [
            { id: 'k240', tag: '240', side: 'red', name: tx('kievBattle.units.k240.name'), sub: tx('kievBattle.units.k240.sub'), kind: 'inf', at: [0, 6], hp: 10, atk: 5, def: 3, look: 'helmet' },
            { id: 'k5g', tag: tx('kievBattle.units.k5g.tag'), side: 'red', name: tx('kievBattle.units.k5g.name'), sub: tx('kievBattle.units.k5g.sub'), kind: 'tank', at: [1, 6], hp: 10, atk: 6, def: 3 },
            { id: 'k50', tag: tx('kievBattle.units.k50.tag'), side: 'red', name: tx('kievBattle.units.k50.name'), sub: tx('kievBattle.units.k50.sub'), kind: 'inf', at: [2, 6], hp: 10, atk: 6, def: 3, lead: true, look: 'helmet' },
            { id: 'k51', tag: tx('kievBattle.units.k51.tag'), side: 'red', name: tx('kievBattle.units.k51.name'), sub: tx('kievBattle.units.k51.sub'), kind: 'inf', at: [2, 7], hp: 10, atk: 6, def: 3, look: 'helmet' },
            { id: 'kart', tag: tx('kievBattle.units.kart.tag'), side: 'red', name: tx('kievBattle.units.kart.name'), sub: tx('kievBattle.units.kart.sub'), kind: 'heavyart', at: [1, 9], hp: 7, atk: 6, def: 1,
                feat: { id: 'forty-minutes', name: tx('kievBattle.units.kart.feat.name'), kind: 'prep', dmg: 3, text: tx('kievBattle.units.kart.feat.text'), history: tx('kievBattle.units.kart.feat.history') } },
            { id: 'k6g', tag: tx('kievBattle.units.k6g.tag'), side: 'red', name: tx('kievBattle.units.k6g.name'), sub: tx('kievBattle.units.k6g.sub'), kind: 'tank', at: [0, 9], hp: 10, atk: 6, def: 3, arrive: 2, person: [tx('kievBattle.units.k6g.person.0'), 'pavel-rybalko'],
                feat: { id: 'headlights-sirens', name: tx('kievBattle.units.k6g.feat.name'), kind: 'charge', plus: 3, text: tx('kievBattle.units.k6g.feat.text'), history: tx('kievBattle.units.k6g.feat.history') } },
            { id: 'k7g', tag: tx('kievBattle.units.k7g.tag'), side: 'red', name: tx('kievBattle.units.k7g.name'), sub: tx('kievBattle.units.k7g.sub'), kind: 'tank', at: [0, 10], hp: 10, atk: 6, def: 3, arrive: 2, card: 'tankarmy' },
            { id: 'k1c', tag: tx('kievBattle.units.k1c.tag'), side: 'red', name: tx('kievBattle.units.k1c.name'), sub: tx('kievBattle.units.k1c.sub'), kind: 'dragoon', at: [2, 10], hp: 8, atk: 5, def: 2, arrive: 3, need: 2 },
            { id: 'kcz', tag: tx('kievBattle.units.kcz.tag'), side: 'red', name: tx('kievBattle.units.kcz.name'), sub: tx('kievBattle.units.kcz.sub'), kind: 'inf', at: [2, 9], hp: 8, atk: 5, def: 3, look: 'helmet' },
            { id: 'khq2', tag: tx('kievBattle.units.khq2.tag'), pic: 'hq', side: 'red', name: tx('kievBattle.units.khq2.name'), sub: tx('kievBattle.units.khq2.sub'), kind: 'hq', at: [0, 10], hp: 6, atk: 3, def: 3, person: [tx('kievBattle.units.khq2.person.0'), 'nikolai-vatutin'],
                feat: { id: 'regroup', name: tx('kievBattle.units.khq2.feat.name'), kind: 'regroup', plus: 2, text: tx('kievBattle.units.khq2.feat.text') + HQ_RESTS, history: tx('kievBattle.units.khq2.feat.history'), mv: 2 } },
            { id: 'k88', tag: '88', side: 'axis', name: tx('kievBattle.units.k88.name'), sub: tx('kievBattle.units.k88.sub'), kind: 'inf', at: [0, 5], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'k208', tag: '208', side: 'axis', name: tx('kievBattle.units.k208.name'), sub: tx('kievBattle.units.k208.sub'), kind: 'inf', at: [2, 5], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'k68', tag: '68', side: 'axis', name: tx('kievBattle.units.k68.name'), sub: tx('kievBattle.units.k68.sub'), kind: 'inf', at: [3, 6], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'k75', tag: '75', side: 'axis', name: tx('kievBattle.units.k75.name'), sub: tx('kievBattle.units.k75.sub'), kind: 'inf', at: [3, 7], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'k20m', tag: tx('kievBattle.units.k20m.tag'), side: 'axis', name: tx('kievBattle.units.k20m.name'), sub: tx('kievBattle.units.k20m.sub'), kind: 'motor', at: [5, 5], hp: 11, atk: 6, def: 3, role: 'field', reach: 9, wake: 2 },
            { id: 'k82', tag: '82', side: 'axis', name: tx('kievBattle.units.k82.name'), sub: tx('kievBattle.units.k82.sub'), kind: 'inf', at: [5, 7], hp: 10, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'kgar', tag: tx('kievBattle.units.kgar.tag'), side: 'axis', name: tx('kievBattle.units.kgar.name'), sub: tx('kievBattle.units.kgar.sub'), kind: 'garrison', at: [6, 7], hp: 10, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'k25p', tag: tx('kievBattle.units.k25p.tag'), side: 'axis', name: tx('kievBattle.units.k25p.name'), sub: tx('kievBattle.units.k25p.sub'), kind: 'tank', at: [8, 0], hp: 11, atk: 7, def: 3, role: 'field', reach: 9, arrive: 5 },
        ],
        summary: tx('kievBattle.summary'),
        brief: [
            tx('kievBattle.brief.0'),
            tx('kievBattle.brief.1'),
        ],
        mission: {
            result: [
                [tx('kievBattle.mission.result.0.0'), tx('kievBattle.mission.result.0.1')],
                [tx('kievBattle.mission.result.1.0'), tx('kievBattle.mission.result.1.1')],
            ],
            arrive: [
                [tx('kievBattle.mission.arrive.0.0'), tx('kievBattle.mission.arrive.0.1')],
                [tx('kievBattle.mission.arrive.1.0'), tx('kievBattle.mission.arrive.1.1')],
            ],
            plan: [
                ['', [tx('kievBattle.mission.plan.0.1.0'), tx('kievBattle.mission.plan.0.1.1'), tx('kievBattle.mission.plan.0.1.2')]],
            ],
        },
        history: tx('kievBattle.history'),
    };


    // ── The map ──
    // The trunk railways of 1941 by station [lat, lon] (approximate);
    // junctions repeat the same coordinates so the lines make one net.
    const M = [55.76, 37.62];
    const railways = [
        { id: 'october', name: tx('railways.october.name'), label: [57.6, 35.2], pts: [M, [56.86, 35.90], [57.88, 34.05], [59.12, 31.68], [59.94, 30.31]] },
        { id: 'novgorod', name: tx('railways.novgorod.name'), pts: [[59.12, 31.68], [58.52, 31.27]] },
        { id: 'baltic', name: tx('railways.baltic.name'), pts: [[59.94, 30.31], [58.74, 29.85], [57.82, 28.33], [57.54, 25.42], [56.95, 24.11]] },
        { id: 'pskov-novgorod', name: tx('railways.pskov-novgorod.name'), pts: [[58.52, 31.27], [58.02, 29.9], [57.82, 28.33]] },
        { id: 'prussia', name: tx('railways.prussia.name'), pts: [[56.95, 24.11], [55.93, 23.32], [55.08, 21.88], [54.71, 20.51]] },
        { id: 'minsk', name: tx('railways.minsk.name'), label: [54.9, 31.0], pts: [M, [55.50, 36.03], [55.21, 34.30], [54.78, 32.05], [54.51, 30.42], [53.90, 27.57], [53.13, 26.01], [52.10, 23.70]] },
        { id: 'warsaw', name: tx('railways.warsaw.name'), pts: [[52.10, 23.70], [52.23, 21.01], [52.41, 16.93], [52.34, 14.55], [52.52, 13.40]] },
        { id: 'kursk', name: tx('railways.kursk.name'), pts: [M, [54.19, 37.62], [52.97, 36.07], [51.73, 36.19], [50.60, 36.59], [49.99, 36.23]] },
        { id: 'ryazan', name: tx('railways.ryazan.name'), pts: [M, [54.63, 39.74], [52.90, 40.50], [52.50, 39.93], [51.67, 39.20], [50.20, 39.57], [48.15, 40.20], [47.24, 39.71]] },
        { id: 'voronezh-kursk', name: tx('railways.voronezh-kursk.name'), pts: [[51.67, 39.20], [51.83, 38.13], [51.73, 36.19]] },
        { id: 'kiev', name: tx('railways.kiev.name'), pts: [[49.99, 36.23], [49.59, 34.55], [50.45, 30.52]] },
        { id: 'lvov', name: tx('railways.lvov.name'), pts: [[50.45, 30.52], [49.71, 28.83], [50.18, 27.06], [49.84, 24.03], [49.78, 22.77], [50.06, 19.94]] },
        { id: 'prague', name: tx('railways.prague.name'), pts: [[50.06, 19.94], [49.84, 18.29], [49.59, 17.25], [50.08, 14.44]] },
        { id: 'stalingrad', name: tx('railways.stalingrad.name'), label: [51.0, 43.0], pts: [[52.50, 39.93], [51.20, 42.25], [49.80, 43.66], [48.71, 44.51]] },
        { id: 'likhaya', name: tx('railways.likhaya.name'), pts: [[48.71, 44.51], [48.35, 41.83], [48.15, 40.20]] },
        { id: 'donbass', name: tx('railways.donbass.name'), pts: [[47.24, 39.71], [47.21, 38.93], [48.00, 37.80]] },
        { id: 'odessa', name: tx('railways.odessa.name'), pts: [[48.00, 37.80], [48.46, 35.05], [47.90, 33.34], [46.97, 32.00], [46.48, 30.73]] },
        { id: 'bucharest', name: tx('railways.bucharest.name'), pts: [[46.48, 30.73], [46.84, 29.63], [47.16, 27.59], [44.94, 26.02], [44.43, 26.10]] },
        { id: 'danube', name: tx('railways.danube.name'), pts: [[44.43, 26.10], [44.32, 23.80], [45.75, 21.23], [46.25, 20.15], [47.50, 19.04], [47.69, 17.63], [48.21, 16.37]] },
        { id: 'caucasus', name: tx('railways.caucasus.name'), label: [44.9, 42.3], pts: [[47.24, 39.71], [45.85, 40.13], [45.00, 41.12], [44.21, 43.14], [43.32, 45.69]] },
        { id: 'kuban', name: tx('railways.kuban.name'), pts: [[45.85, 40.13], [45.04, 38.98]] },
        { id: 'crimea', name: tx('railways.crimea.name'), pts: [[45.04, 38.98], [45.35, 36.47], [45.71, 34.39], [44.95, 34.10], [44.62, 33.53]] },
    ];

    const map = {
        box: { west: 11.5, east: 48.5, south: 42.2, north: 61.2 }, control: 'great-patriotic-war', title: tx('map.title'),
        hub: moscow, hubId: 'moscow', railways,
        labelAt: { 힘키: [-4, -9, 'end'], 모자이스크: [-6, 14, 'end'], 뱌지마: [0, -9, 'middle'], 하리코프: [8, 4, 'start'], 스탈리노: [0, -9, 'middle'] },
        places: [
            [tx('map.places.0.0'), 50.9, 46.1, 'river'], [tx('map.places.1.0'), 49.6, 41.2, 'river'], [tx('map.places.2.0'), 49.2, 32.4, 'river'], [tx('map.places.3.0'), 51.4, 21.6, 'river'], [tx('map.places.4.0'), 52.9, 14.5, 'river'],
            [tx('map.places.5.0'), 53.2, 28.6, 'region'], [tx('map.places.6.0'), 48.9, 31.0, 'region'], [tx('map.places.7.0'), 45.3, 34.3, 'region'], [tx('map.places.8.0'), 48.5, 38.6, 'region'], [tx('map.places.9.0'), 43.6, 43.0, 'region'],
            [tx('map.places.10.0'), 57.4, 25.6, 'region'], [tx('map.places.11.0'), 54.0, 21.3, 'region'], [tx('map.places.12.0'), 45.6, 25.2, 'region'], [tx('map.places.13.0'), 46.9, 19.8, 'region'], [tx('map.places.14.0'), 51.6, 19.6, 'region'],
            [tx('map.places.15.0'), 56.26, 34.33, 'town', 'above'], [tx('map.places.16.0'), 54.19, 37.62, 'town', 'below'], [tx('map.places.17.0'), 52.97, 36.07, 'town'], [tx('map.places.18.0'), 51.73, 36.19, 'town', 'below'],
            [tx('map.places.19.0'), 59.64, 33.53, 'town', 'above'], [tx('map.places.20.0'), 54.57, 33.17, 'town', 'below'], [tx('map.places.21.0'), 48.69, 43.53, 'town', 'below'], [tx('map.places.22.0'), 53.15, 29.23, 'town', 'below'],
            [tx('map.places.23.0'), 49.42, 31.26, 'town', 'below'], [tx('map.places.24.0'), 44.61, 40.10, 'town', 'below'],
        ],
        beyond: [[tx('map.beyond.0.0'), 56.84, 60.6], [tx('map.beyond.1.0'), 68.97, 33.08], [tx('map.beyond.2.0'), 53.2, 50.15], [tx('map.beyond.3.0'), 40.41, 49.87], [tx('map.beyond.4.0'), 51.56, 13.0]],
        // The decisive operations shown step by step on the map before their seasons.
        operations: {
            uranus: {
                title: tx('map.operations.uranus.title'), who: [tx('map.operations.uranus.who.0'), 'vasilevsky'], turn: 'uranus', phase: 'plan', flag: 'uranusReady',
                steps: [
                    {
                        date: tx('map.operations.uranus.steps.0.date'), text: tx('map.operations.uranus.steps.0.text'),
                        draw: [{ gather: [49.58, 42.73], name: tx('map.operations.uranus.steps.0.draw.0.name') }, { side: 'red', style: 'strike', path: [[49.58, 42.73], [49.20, 42.95], [48.69, 43.53]], name: tx('map.operations.uranus.steps.0.draw.1.name') }],
                    },
                    {
                        date: tx('map.operations.uranus.steps.1.date'), text: tx('map.operations.uranus.steps.1.text'),
                        draw: [{ gather: [48.25, 44.55], name: tx('map.operations.uranus.steps.1.draw.0.name') }, { side: 'red', style: 'strike', path: [[48.25, 44.55], [48.40, 44.05], [48.63, 43.65]], name: tx('map.operations.uranus.steps.1.draw.1.name') }],
                    },
                    {
                        date: tx('map.operations.uranus.steps.2.date'), text: tx('map.operations.uranus.steps.2.text'),
                        draw: [{ clash: [48.66, 43.60], name: tx('map.operations.uranus.steps.2.draw.0.name') }],
                    },
                ],
            },
            bagration: {
                title: tx('map.operations.bagration.title'), who: [tx('map.operations.bagration.who.0'), 'konstantin-rokossovsky'], turn: 'bagration', phase: 'plan', flag: 'belarus',
                steps: [
                    {
                        date: tx('map.operations.bagration.steps.0.date'), text: tx('map.operations.bagration.steps.0.text'),
                        draw: [
                            { side: 'red', style: 'strike', path: [[55.55, 31.00], [55.19, 30.20]], name: tx('map.operations.bagration.steps.0.draw.0.name') },
                            { side: 'red', style: 'strike', path: [[54.60, 31.40], [54.51, 30.42]], name: tx('map.operations.bagration.steps.0.draw.1.name') },
                            { side: 'red', style: 'strike', path: [[53.09, 30.05], [53.15, 29.23]], name: tx('map.operations.bagration.steps.0.draw.2.name') },
                            { side: 'red', style: 'strike', path: [[52.50, 29.60], [52.80, 29.42], [53.15, 29.23]], name: tx('map.operations.bagration.steps.0.draw.3.name') },
                        ],
                    },
                    {
                        date: tx('map.operations.bagration.steps.1.date'), text: tx('map.operations.bagration.steps.1.text'),
                        draw: [{ clash: [55.19, 30.20], name: tx('map.operations.bagration.steps.1.draw.0.name') }, { clash: [53.15, 29.23], name: tx('map.operations.bagration.steps.1.draw.1.name') }],
                    },
                    {
                        date: tx('map.operations.bagration.steps.2.date'), text: tx('map.operations.bagration.steps.2.text'),
                        draw: [
                            { side: 'red', style: 'strike', path: [[54.51, 30.42], [54.23, 28.50], [53.90, 27.57]] },
                            { side: 'red', style: 'strike', path: [[53.15, 29.23], [53.45, 28.30], [53.90, 27.57]] },
                            { clash: [53.90, 27.57], name: tx('map.operations.bagration.steps.2.draw.2.name') },
                        ],
                    },
                ],
            },
        },
        legend: [['cw-key-held', tx('map.legend.0.1')], ['cw-key-lost k-axis', tx('map.legend.1.1')]],
        historyLegend: [['is-red', tx('map.historyLegend.0.1')], ['is-blue', tx('map.historyLegend.1.1')], ['is-purple', tx('map.historyLegend.2.1')], ['is-gray', tx('map.historyLegend.3.1')]],
    };

    // ── Pictures (public/images/great-patriotic-war/, CREDITS.md there) ──
    const C = file => 'https://commons.wikimedia.org/wiki/File:' + file;
    const pictures = {
        cover: { w: 1600, h: 1155, sm: true, caption: tx('pictures.cover.caption'), credit: [tx('pictures.cover.credit.0'), C('Raising_a_flag_over_the_Reichstag_-_Restoration.jpg')] },
        barbarossa: { w: 1178, h: 1600, sm: true, caption: tx('pictures.barbarossa.caption'), credit: [tx('pictures.barbarossa.credit.0'), C('Первый_день_войны._Объявление_о_начале_Великой_Отечественной_войны._Улица_25-го_Октября.jpg')] },
        smolensk1941: { w: 1600, h: 1051, sm: true, caption: tx('pictures.smolensk1941.caption'), credit: [tx('pictures.smolensk1941.credit.0'), C('Беженцы_на_дороге_в_Белорусской_ССР_конец_июня_1941_г._фото_Минскера.jpg')] },
        yelnya: { w: 1600, h: 1123, sm: true, caption: tx('pictures.yelnya.caption'), credit: [tx('pictures.yelnya.credit.0'), C('Продвижение_советских_войск_24-й_и_43-й_армий_Резервного_фронта_через_освобожденный_город_Ельня,_1941_г.jpg')] },
        "moscow-parade": { w: 1600, h: 1053, sm: true, caption: tx('pictures.moscow-parade.caption'), credit: [tx('pictures.moscow-parade.credit.0'), C('Парад_а_Красной_площади_7_ноября_1941_года._Пулеметчики.jpg')] },
        "moscow-defence": { w: 1127, h: 688, sm: true, caption: tx('pictures.moscow-defence.caption'), credit: [tx('pictures.moscow-defence.credit.0'), C('Противотанковые_ежи_и_баррикады_у_комбината_«Правда».jpg')] },
        "moscow-counter": { w: 1311, h: 816, sm: true, caption: tx('pictures.moscow-counter.caption'), credit: [tx('pictures.moscow-counter.credit.0'), C('Битва_за_Москву._Советские_войска_на_марше_проходят_через_освобожденный_город_Клин.jpg')] },
        "general-offensive": { w: 1024, h: 682, sm: true, caption: tx('pictures.general-offensive.caption'), credit: [tx('pictures.general-offensive.credit.0'), C('RIAN_archive_301_An_attack.jpg')] },
        kuban: { w: 654, h: 1080, caption: tx('pictures.kuban.caption'), credit: [tx('pictures.kuban.credit.0'), C('Alexander_Pokryshkin_1.jpg')] },
        korsun: { w: 1500, h: 972, sm: true, caption: tx('pictures.korsun.caption'), credit: [tx('pictures.korsun.credit.0'), C('Разбитая_немецкая_техника_и_обозы_у_села_Шендеровка_во_время_Корсунь_—_Шевченковской_операции.jpg')] },
        budapest: { w: 1600, h: 1008, sm: true, caption: tx('pictures.budapest.caption'), credit: [tx('pictures.budapest.credit.0'), C('Войска_3-го_Украинского_фронта_в_боях_за_Будапешт.jpg')] },
        kharkov1942: { w: 800, h: 600, caption: tx('pictures.kharkov1942.caption'), credit: [tx('pictures.kharkov1942.credit.0'), C('Семён_Альперин._Бой_в_районе_станции_Терновая._Юго-Западный_фронт._1942_год.jpg')] },
        blau: { w: 800, h: 523, caption: tx('pictures.blau.caption'), credit: [tx('pictures.blau.credit.0'), C('Bundesarchiv_Bild_183-B28114,_Russland,_Kampf_um_Stalingrad,_Vormarsch.jpg')] },
        order227: { w: 671, h: 1024, caption: tx('pictures.order227.caption'), credit: [tx('pictures.order227.credit.0'), C('RIAN_archive_602770_Battle_of_Stalingrad.jpg')] },
        uranus: { w: 950, h: 854, sm: true, caption: tx('pictures.uranus.caption'), credit: [tx('pictures.uranus.credit.0'), C('Chiusura_della_sacca.jpg')] },
        paulus: { w: 1196, h: 804, sm: true, caption: tx('pictures.paulus.caption'), credit: [tx('pictures.paulus.credit.0'), C('Паулюс_фото_Копыта.jpg')] },
        kursk: { w: 1600, h: 905, sm: true, caption: tx('pictures.kursk.caption'), credit: [tx('pictures.kursk.credit.0'), C('Soviet_troops_and_T-34_tanks_counterattacking_Kursk_Voronezh_Front_July_1943.jpg')] },
        dnieper: { w: 1600, h: 958, sm: true, caption: tx('pictures.dnieper.caption'), credit: [tx('pictures.dnieper.credit.0'), C('Форсирование_Днепра_в_районе_г.п._Лоев_Гомельской_области.jpg')] },
        leningrad: { w: 1024, h: 688, sm: true, caption: tx('pictures.leningrad.caption'), credit: [tx('pictures.leningrad.credit.0'), C('Фото_"«Дорога_жизни»"_(183932_3).jpg')] },
        bagration: { w: 1600, h: 1067, sm: true, caption: tx('pictures.bagration.caption'), credit: [tx('pictures.bagration.credit.0'), C('Muscovites_on_Parade_of_the_Vanquished.jpg')] },
        warsaw1944: { w: 1095, h: 1600, sm: true, caption: tx('pictures.warsaw1944.caption'), credit: [tx('pictures.warsaw1944.credit.0'), C('Ruins_of_Warsaw_(1945)_3.jpg')] },
        'vistula-oder': { w: 1600, h: 1054, sm: true, caption: tx('pictures.vistula-oder.caption'), credit: [tx('pictures.vistula-oder.credit.0'), C('Советские_саперы_наводят_понтонную_переправу_через_реку_Одер_рядом_с_разрушенным_мостом.jpg')] },
        berlin: { w: 1447, h: 1080, sm: true, caption: tx('pictures.berlin.caption'), credit: [tx('pictures.berlin.credit.0'), C('Темин_Бой_на_улицах_Берлина.jpg')] },
        reichstag: { w: 800, h: 796, caption: tx('pictures.reichstag.caption'), credit: [tx('pictures.reichstag.credit.0'), C('Berlin-_the_Capture_and_Aftermath_of_War_1945-1947_BU8922.jpg')] },
        victory: { w: 1600, h: 1231, sm: true, caption: tx('pictures.victory.caption'), credit: [tx('pictures.victory.credit.0'), C('Field_Marshal_Keitel_signs_German_surrender_terms_in_Berlin_8_May_1945_-_Restoration.jpg')] },
        'stalingrad-city': { w: 1511, h: 1002, sm: true, caption: tx('pictures.stalingrad-city.caption'), credit: [tx('pictures.stalingrad-city.credit.0'), C('Фонтан_«Детский_хоровод».jpg')] },
        'victory-parade': { w: 1600, h: 1063, sm: true, caption: tx('pictures.victory-parade.caption'), credit: [tx('pictures.victory-parade.credit.0'), C('Tankists_on_1945_Victory_Parade.jpg')] },
        'poster-motherland': { w: 800, h: 1200, sm: true, poster: true, caption: tx('pictures.poster-motherland.caption'), credit: [tx('pictures.poster-motherland.credit.0'), C('1941._За_Родину.jpg')] },
        'poster-napoleon': { w: 887, h: 1200, sm: true, poster: true, caption: tx('pictures.poster-napoleon.caption'), credit: [tx('pictures.poster-napoleon.credit.0'), C('1941._Наполеону_было_холодно_в_России,_а_Гитлеру_будет_жарко!.jpg')] },
        'poster-militia': { w: 800, h: 1087, sm: true, poster: true, caption: tx('pictures.poster-militia.caption'), credit: [tx('pictures.poster-militia.credit.0'), C('1941._Плакат_«Вступайте_в_ряды_народного_ополчения!».jpg')] },
    };

    // ── Portraits (art.js FEATURES) ──
    const portraits = {
        stalin: { side: 'red', hair: 'swept', moustache: 'great', grey: true, dress: 'tunic', photo: { file: 'Joseph Stalin official portrait.jpg', by: 'Ivan Shagin', licence: 'Public domain' } },
        molotov: { side: 'red', hair: 'swept', glasses: 'pince', moustache: true, dress: 'suit', photo: { file: 'V.M. Molotov TASS Portrait Trim Edit.jpg', by: 'G. Weil for TASS', licence: 'Public domain' } },
        zhukov: { side: 'red', cap: 'peaked', face: 'square', dress: 'tunic', photo: { file: 'Zhukov-LIFE-1944-1945.jpg', by: 'Grigory Vayl', licence: 'Public domain' } },
        vasilevsky: { side: 'red', cap: 'peaked', face: 'square', brows: 'heavy', dress: 'boards', photo: { file: 'Aleksandr Vasilevsky 4.jpg', by: tx('portraits.vasilevsky.photo.by'), licence: 'CC BY 4.0' } },
        'boris-shaposhnikov': { side: 'red', hair: 'swept', face: 'long', grey: true, dress: 'tunic', photo: { file: 'Boris Shaposhnikov 02.jpg', by: tx('portraits.boris-shaposhnikov.photo.by'), licence: 'CC BY 4.0' } },
        timoshenko: { side: 'red', hair: 'bald', face: 'long', dress: 'tunic', photo: { file: 'Semyon Timoshenko.jpg', by: tx('portraits.timoshenko.photo.by'), licence: 'CC BY 4.0' } },
        'semyon-budyonny': { side: 'red', cap: 'peaked', moustache: 'great', dress: 'tunic', photo: { file: 'Маршал Советского Союза Семён Михайлович Будённый.jpg', by: tx('portraits.semyon-budyonny.photo.by'), licence: 'CC BY 4.0' } },
        voznesensky: { side: 'red', hair: 'swept', face: 'square', dress: 'suit', photo: { file: 'Voznesenskiy NA.jpg', by: tx('portraits.voznesensky.photo.by'), licence: 'Public domain' } },
        'mikhail-kirponos': { side: 'red', cap: 'peaked', face: 'long', dress: 'tunic', photo: { file: 'Mikhail Petrovich Kirponos.jpg', by: tx('portraits.mikhail-kirponos.photo.by'), licence: 'Public domain' } },
        'konstantin-rokossovsky': { side: 'red', cap: 'peaked', face: 'long', dress: 'boards', photo: { file: 'Маршал Советского Союза дважды Герой Советского Союза Константин Константинович Рокоссовский.jpg', by: tx('portraits.konstantin-rokossovsky.photo.by'), licence: 'CC BY 4.0' } },
        'kirill-meretskov': { side: 'red', cap: 'ushanka', face: 'square', dress: 'greatcoat', photo: { file: 'Kirill Afanasievich Meretskov 1.jpg', by: tx('portraits.kirill-meretskov.photo.by'), licence: 'Public domain' } },
        chuikov: { side: 'red', hair: 'shock', face: 'square', brows: 'heavy', dress: 'tunic', photo: { file: 'Vasily Chuikov\'s photo from autograf.jpg', by: 'Главархив Москвы', licence: 'CC BY 4.0' } },
        beria: { side: 'red', hair: 'bald', glasses: 'pince', dress: 'suit', photo: { file: 'Lavrentiy Beria portrait 2.jpg', by: tx('portraits.beria.photo.by'), licence: 'Public domain' } },
        'nikolai-vatutin': { side: 'red', cap: 'peaked', face: 'square', dress: 'boards', photo: { file: 'Командующий Воронежским фронтом генерал армии Н.Ф. Ватутин.jpg', by: tx('portraits.nikolai-vatutin.photo.by'), licence: 'CC BY 4.0' } },
        'ivan-tyulenev': { side: 'red', cap: 'peaked', moustache: true, dress: 'tunic', photo: { file: 'Ivan Vladimirovich Tyulenev 2.jpg', by: tx('portraits.ivan-tyulenev.photo.by'), licence: 'CC BY 4.0' } },
        'pavel-rotmistrov': { side: 'red', cap: 'peaked', glasses: 'round', moustache: true, dress: 'boards', photo: { file: 'Rotmistrov PA.jpg', by: tx('portraits.pavel-rotmistrov.photo.by'), licence: 'Public domain' } },
        'fyodor-tolbukhin': { side: 'red', cap: 'peaked', brows: 'heavy', dress: 'boards', photo: { file: 'Fyodor Tolbukhin.jpg', by: tx('portraits.fyodor-tolbukhin.photo.by'), licence: 'CC BY 4.0' } },
        'ivan-konev': { side: 'red', hair: 'bald', face: 'square', dress: 'boards', photo: { file: 'Ivan Stepanovich Konev.jpg', by: tx('portraits.ivan-konev.photo.by'), licence: 'CC BY 4.0' } },
        'vasily-sokolovsky': { side: 'red', cap: 'peaked', face: 'long', brows: 'heavy', dress: 'boards', photo: { file: 'Vasily Sokolovsky 2.jpg', by: tx('portraits.vasily-sokolovsky.photo.by'), licence: 'CC BY 4.0' } },
        'leonid-govorov': { side: 'red', cap: 'peaked', moustache: true, dress: 'boards', photo: { file: 'Leonid Govorov 1.jpg', by: tx('portraits.leonid-govorov.photo.by'), licence: 'CC BY 4.0' } },
        malinovsky: { side: 'red', hair: 'swept', face: 'square', brows: 'heavy', dress: 'boards', photo: { file: 'Rodion Malinovsky 1.jpg', by: tx('portraits.malinovsky.photo.by'), licence: 'CC BY 4.0' } },
        'aleksei-antonov': { side: 'red', hair: 'swept', face: 'long', dress: 'boards', photo: { file: 'Aleksei Antonov 3.jpg', by: tx('portraits.aleksei-antonov.photo.by'), licence: 'CC BY 4.0' } },
        'ivan-bagramyan': { side: 'red', hair: 'bald', moustache: true, dress: 'boards', photo: { file: 'Портрет Баграмяна в цвете.jpg', by: tx('portraits.ivan-bagramyan.photo.by'), licence: 'CC BY 4.0' } },
        'alexander-shcherbakov': { side: 'red', hair: 'swept', glasses: 'round', dress: 'tunic', photo: { file: 'Shcherbakov 1.jpg', by: 'Post of USSR', licence: 'Public domain' } },
        sorge: { side: 'red', hair: 'shock', face: 'long', brows: 'heavy', dress: 'suit', photo: { file: 'Bundesarchiv Bild 183-1985-1003-020, Richard Sorge.jpg', by: tx('portraits.sorge.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'alexander-novikov': { side: 'red', cap: 'peaked', dress: 'boards', photo: { file: 'Alexander Novikov, 1943.jpg', by: tx('portraits.alexander-novikov.photo.by'), licence: 'Public domain' } },
        'pavel-rybalko': { side: 'red', hair: 'bald', brows: 'heavy', dress: 'boards', photo: { file: 'Pavel Rybalko 2.jpg', by: tx('portraits.pavel-rybalko.photo.by'), licence: 'CC BY 4.0' } },
        'panteleimon-ponomarenko': { side: 'red', hair: 'swept', dress: 'tunic', photo: { file: 'P.K. Ponomarenko TASS Portrait Trim Edit.jpg', by: 'G. Weil for TASS', licence: 'Public domain' } },
        'mikhail-katukov': { side: 'red', cap: 'ushanka', face: 'long', dress: 'leather', photo: { file: 'Marshal of Tank Troops Mikhail Katukov.jpg', by: tx('portraits.mikhail-katukov.photo.by'), licence: 'CC BY 4.0' } },
        'alexander-rodimtsev': { side: 'red', cap: 'pilotka', face: 'long', dress: 'tunic', photo: { file: 'Coronel General Aleksandr Rodímtsev.jpg', by: tx('portraits.alexander-rodimtsev.photo.by'), licence: 'CC BY 4.0' } },
        'andrei-yeryomenko': { side: 'red', cap: 'peaked', face: 'square', brows: 'heavy', dress: 'greatcoat', photo: { file: 'Маршал Советского Союза Герой Советского Союза Андрей Иванович Ерёменко (cropped).jpg', by: tx('portraits.andrei-yeryomenko.photo.by'), licence: 'CC BY 4.0' } },
        'pavel-batov': { side: 'red', cap: 'pilotka', dress: 'boards', photo: { file: 'Pavel Batov 2.jpg', by: tx('portraits.pavel-batov.photo.by'), licence: 'CC BY 4.0' } },
        voroshilov: { side: 'red', cap: 'peaked', moustache: true, brows: 'heavy', dress: 'tunic', photo: { file: 'Kliment Voroshilov.jpg', by: tx('portraits.voroshilov.photo.by'), licence: 'Public domain' } },
        'nikolai-voronov': { side: 'red', hair: 'swept', face: 'long', dress: 'tunic', photo: { file: 'Nikolay Voronov 1.jpg', by: tx('portraits.nikolai-voronov.photo.by'), licence: 'CC BY 4.0' } },
        'lev-mekhlis': { side: 'red', hair: 'shock', face: 'long', dress: 'tunic', photo: { file: 'Лев Захарович Мехлис.jpg', by: 'Grigory Vayl', licence: 'Public domain' } },
        // Soldiers who speak for their units, by the year's uniform.
        'red-soldier-41': { side: 'red', cap: 'pilotka', dress: 'tunic' },
        'red-soldier-42': { side: 'red', cap: 'helmet', dress: 'greatcoat' },
        'red-soldier-43': { side: 'red', cap: 'helmet', moustache: true, dress: 'boards' },
        'red-soldier-45': { side: 'red', cap: 'pilotka', moustache: true, dress: 'boards' },
        'winston-churchill': { side: 'interv', hair: 'bald', face: 'square', dress: 'suit', photo: { file: 'Sir Winston Churchill - 19086236948 (restored).jpg', by: tx('portraits.winston-churchill.photo.by'), licence: 'Public domain' } },
        'tadeusz-bor-komorowski': { side: 'national', cap: 'maciejowka', moustache: true, dress: 'field', photo: { file: 'Tadeusz Bor Komorowski.jpg', by: tx('portraits.tadeusz-bor-komorowski.photo.by'), licence: 'Public domain' } },
        'adolf-hitler': { side: 'axis', hair: 'swept', moustache: true, dress: 'feldgrau', photo: { file: 'Adolf Hitler cropped restored 3x4.jpg', by: tx('portraits.adolf-hitler.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'wilhelm-ritter-von-leeb': { side: 'axis', cap: 'peaked', face: 'long', grey: true, moustache: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 146-1969-048B-01A, Wilhelm Ritter von Leeb.jpg', by: tx('portraits.wilhelm-ritter-von-leeb.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'heinz-guderian': { side: 'axis', cap: 'peaked', moustache: true, dress: 'feldgrau', photo: { file: 'Heinz Guderian portrait.jpg', by: tx('portraits.heinz-guderian.photo.by'), licence: 'Public domain' } },
        'hermann-hoth': { side: 'axis', cap: 'peaked', face: 'long', dress: 'feldgrau', photo: { file: 'Photo of German Colonel General Hermann Hoth.png', by: tx('portraits.hermann-hoth.photo.by'), licence: 'CC BY 2.5' } },
        'erich-von-manstein': { side: 'axis', cap: 'peaked', face: 'long', brows: 'heavy', dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 183-H01758, Erich v. Manstein.jpg', by: tx('portraits.erich-von-manstein.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'friedrich-paulus': { side: 'axis', cap: 'peaked', face: 'long', grey: true, dress: 'greatcoat', photo: { file: 'Bundesarchiv Bild 183-B24575, Friedrich Paulus.jpg', by: tx('portraits.friedrich-paulus.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'walter-model': { side: 'axis', cap: 'peaked', glasses: 'round', dress: 'feldgrau', photo: { file: 'Walther Model on the front (b) (cropped).jpg', by: tx('portraits.walter-model.photo.by'), licence: 'Public domain' } },
        'gotthard-heinrici': { side: 'axis', cap: 'peaked', face: 'square', dress: 'feldgrau', photo: { file: 'Gotthard Heinrici.jpg', by: tx('portraits.gotthard-heinrici.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'gerd-von-rundstedt': { side: 'axis', cap: 'peaked', face: 'long', grey: true, brows: 'heavy', dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 183-L08129, Gerd v. Rundstedt.jpg', by: tx('portraits.gerd-von-rundstedt.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'ewald-von-kleist': { side: 'axis', cap: 'peaked', face: 'square', grey: true, moustache: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 183-1986-0210-503, General Ewald von Kleist.jpg', by: tx('portraits.ewald-von-kleist.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'johannes-friessner': { side: 'axis', cap: 'peaked', face: 'long', moustache: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 146-1984-018-27A, Johannes Friessner.jpg', by: tx('portraits.johannes-friessner.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'otto-wohler': { side: 'axis', face: 'square', dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 183-2007-0313-500, Rumänien, Otto Wöhler bei Lagebesprechung.jpg', by: tx('portraits.otto-wohler.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'georg-von-kuchler': { side: 'axis', cap: 'peaked', face: 'square', grey: true, brows: 'heavy', dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 183-R63872, Georg von Küchler.jpg', by: tx('portraits.georg-von-kuchler.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'fedor-von-bock': { side: 'axis', cap: 'peaked', grey: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 146-1977-120-11, Fedor von Bock.jpg', by: tx('portraits.fedor-von-bock.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'karl-adolf-hollidt': { side: 'axis', hair: 'bald', face: 'long', dress: 'feldgrau', photo: { file: 'Karl Hollidt, defendant in High Command Trial.jpg', by: tx('portraits.karl-adolf-hollidt.photo.by'), licence: 'Public domain' } },
        'gunther-von-kluge': { side: 'axis', hair: 'swept', face: 'square', grey: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 183-2004-0524-500, Günther v. Kluge.jpg', by: tx('portraits.gunther-von-kluge.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'ferdinand-schorner': { side: 'axis', cap: 'peaked', glasses: 'round', face: 'square', grey: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 183-L29176, Ferdinand Schörner.jpg', by: tx('portraits.ferdinand-schorner.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'josef-harpe': { side: 'axis', cap: 'peaked', face: 'square', grey: true, brows: 'heavy', moustache: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 146-1981-104-30, Josef Harpe.jpg', by: tx('portraits.josef-harpe.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'lothar-rendulic': { side: 'axis', cap: 'peaked', glasses: 'round', moustache: true, dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 146-1995-027-32A, Lothar Rendulic.jpg', by: tx('portraits.lothar-rendulic.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'helmuth-weidling': { side: 'axis', cap: 'stahlhelm', glasses: 'round', dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 146-1983-028-05, Helmuth Weidling.jpg', by: tx('portraits.helmuth-weidling.photo.by'), licence: 'CC BY-SA 3.0 de', v: 2 } },
        'ion-antonescu': { side: 'axis', cap: 'peaked', face: 'square', brows: 'heavy', dress: 'epaulets', photo: { file: 'Ion Antonescu 1941.jpg', by: tx('portraits.ion-antonescu.photo.by'), licence: 'Public domain' } },
        'erhard-raus': { side: 'axis', cap: 'peaked', glasses: 'round', face: 'long', dress: 'feldgrau', photo: { file: 'Unser Heer, Folge 22 (1943), General der Panzertruppen Erhard Raus.png', by: 'Oberkommando des Heeres', licence: 'Public domain' } },
        'mihail-lascar': { side: 'axis', cap: 'peaked', moustache: true, grey: true, dress: 'feldgrau', photo: { file: 'MihailLascar.jpg', by: 'MAPN', licence: 'CC BY-SA 3.0' } },
        'michael-wittmann': { side: 'axis', cap: 'peaked', dress: 'feldgrau', photo: { file: 'Wittmann Michael (2-368).jpg', by: 'Buschel', licence: 'Public domain' } },
        'paul-hausser': { side: 'axis', cap: 'peaked', grey: true, face: 'long', dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 146-1973-122-16, Paul Hausser (cropped).jpg', by: tx('portraits.paul-hausser.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'adolf-hamann': { side: 'axis', cap: 'peaked', face: 'square', brows: 'heavy', dress: 'feldgrau', photo: { file: 'Adolf Hamann.jpg', by: tx('portraits.adolf-hamann.photo.by'), licence: 'Public domain' } },
        'wilhelm-mohnke': { side: 'axis', cap: 'stahlhelm', face: 'long', dress: 'feldgrau', photo: { file: 'SSWilhelmMohnke.jpg', wiki: 'en', by: tx('portraits.wilhelm-mohnke.photo.by'), licence: 'Fair use' } },
        'wolfram-von-richthofen': { side: 'axis', cap: 'peaked', face: 'square', grey: true, dress: 'feldgrau', photo: { file: 'Porträt Generalmajor Wolfram Freiherr von Richthofen, sitzend Bild 183-J1005-0502-001 (cropped).jpg', by: tx('portraits.wolfram-von-richthofen.photo.by'), licence: 'Public domain' } },
        'lydia-litvyak': { side: 'red', cap: 'pilotka', dress: 'leather', photo: { file: 'Lidia Litviak.jpg', by: tx('portraits.lydia-litvyak.photo.by'), licence: 'CC0' } },
        'alexander-gorovets': { side: 'red', cap: 'pilotka', brows: 'heavy', dress: 'tunic', photo: { file: 'Александр Константинович Горовец.jpg', wiki: 'ru', by: tx('portraits.alexander-gorovets.photo.by'), licence: 'Fair use' } },
        'ivan-kozhedub': { side: 'red', hair: 'swept', face: 'square', dress: 'tunic', photo: { file: 'Иван Никитович Кожедуб, август 1945 г.jpg', by: 'Boris Ilyich Velyashev', licence: 'Public domain', v: 2 } },
        'alexander-pokryshkin': { side: 'red', cap: 'peaked', brows: 'heavy', dress: 'tunic', photo: { file: 'Alexander Pokryshkin 1.jpg', by: tx('portraits.alexander-pokryshkin.photo.by'), licence: 'CC BY 4.0' } },
        'yevdokiya-bershanskaya': { side: 'red', cap: 'pilotka', face: 'square', dress: 'leather', photo: { file: 'Евдокия Давыдовна Бершанская.jpg', by: tx('portraits.yevdokiya-bershanskaya.photo.by'), licence: 'Public domain' } },
        'karl-pfeffer-wildenbruch': { side: 'axis', cap: 'peaked', glasses: 'round', face: 'square', dress: 'feldgrau', photo: { file: 'Bundesarchiv Bild 101III-Ege-237-06A, Karl Pfeffer-Wildenbruch.jpg', by: tx('portraits.karl-pfeffer-wildenbruch.photo.by'), licence: 'CC BY-SA 3.0 de' } },
        'pavel-belov': { side: 'red', cap: 'papakha', face: 'square', moustache: true, dress: 'greatcoat', photo: { file: 'Белов.jpg', by: 'Военные корреспонденты', licence: 'CC0' } },
        'mikhail-grigoryevich-yefremov': { side: 'red', cap: 'ushanka', face: 'long', dress: 'greatcoat', photo: { file: 'Михаил Григорьевич Ефремов 001.jpg', by: tx('portraits.mikhail-grigoryevich-yefremov.photo.by'), licence: 'Public domain' } },
        'grigory-rechkalov': { side: 'red', cap: 'pilotka', face: 'long', brows: 'heavy', dress: 'leather', photo: { file: 'Grigory Rechkalov.jpg', by: tx('portraits.grigory-rechkalov.photo.by'), licence: 'Public domain' } },
    };

    // What each speaker was at the time ([season id, title] pairs in
    // calendar order when the post changed).
    const roles = {
        stalin: tx('roles.stalin'),
        molotov: tx('roles.molotov'),
        zhukov: [['barbarossa', tx('roles.zhukov.0.1')], ['typhoon', tx('roles.zhukov.1.1')], ['stalingrad', tx('roles.zhukov.2.1')], ['bagration', tx('roles.zhukov.3.1')], ['vistula', tx('roles.zhukov.4.1')]],
        vasilevsky: [['barbarossa', tx('roles.vasilevsky.0.1')],['stalingrad', tx('roles.vasilevsky.1.1')], ['berlin', tx('roles.vasilevsky.2.1')]],
        'boris-shaposhnikov': tx('roles.boris-shaposhnikov'),
        timoshenko: [['barbarossa', tx('roles.timoshenko.0.1')], ['typhoon', tx('roles.timoshenko.1.1')]],
        'semyon-budyonny': tx('roles.semyon-budyonny'),
        voznesensky: tx('roles.voznesensky'),
        'mikhail-kirponos': tx('roles.mikhail-kirponos'),
        'konstantin-rokossovsky': [['typhoon', tx('roles.konstantin-rokossovsky.0.1')], ['uranus', tx('roles.konstantin-rokossovsky.1.1')], ['dnieper', tx('roles.konstantin-rokossovsky.2.1')], ['bagration', tx('roles.konstantin-rokossovsky.3.1')]],
        'kirill-meretskov': tx('roles.kirill-meretskov'),
        chuikov: [['stalingrad', tx('roles.chuikov.0.1')], ['berlin', tx('roles.chuikov.1.1')]],
        beria: tx('roles.beria'),
        'nikolai-vatutin': [['uranus', tx('roles.nikolai-vatutin.0.1')], ['kursk', tx('roles.nikolai-vatutin.1.1')], ['dnieper', tx('roles.nikolai-vatutin.2.1')]],
        'ivan-tyulenev': tx('roles.ivan-tyulenev'),
        'pavel-rotmistrov': tx('roles.pavel-rotmistrov'),
        'fyodor-tolbukhin': [['kursk', tx('roles.fyodor-tolbukhin.0.1')], ['korsun', tx('roles.fyodor-tolbukhin.1.1')], ['berlin', tx('roles.fyodor-tolbukhin.2.1')]],
        'ivan-konev': [['dnieper', tx('roles.ivan-konev.0.1')], ['korsun', tx('roles.ivan-konev.1.1')], ['bagration', tx('roles.ivan-konev.2.1')]],
        'vasily-sokolovsky': tx('roles.vasily-sokolovsky'),
        'leonid-govorov': tx('roles.leonid-govorov'),
        malinovsky: [['uranus', tx('roles.malinovsky.0.1')], ['korsun', tx('roles.malinovsky.1.1')], ['vistula', tx('roles.malinovsky.2.1')]],
        'aleksei-antonov': tx('roles.aleksei-antonov'),
        'ivan-bagramyan': tx('roles.ivan-bagramyan'),
        'lev-mekhlis': tx('roles.lev-mekhlis'),
        'winston-churchill': tx('roles.winston-churchill'),
        'tadeusz-bor-komorowski': tx('roles.tadeusz-bor-komorowski'),
        'adolf-hitler': tx('roles.adolf-hitler'),
        'wilhelm-ritter-von-leeb': tx('roles.wilhelm-ritter-von-leeb'),
        'heinz-guderian': tx('roles.heinz-guderian'),
        'hermann-hoth': tx('roles.hermann-hoth'),
        'erich-von-manstein': [['blau', tx('roles.erich-von-manstein.0.1')], ['uranus', tx('roles.erich-von-manstein.1.1')], ['kursk', tx('roles.erich-von-manstein.2.1')]],
        'friedrich-paulus': tx('roles.friedrich-paulus'),
        'walter-model': [['general', tx('roles.walter-model.0.1')], ['bagration', tx('roles.walter-model.1.1')]],
        'gotthard-heinrici': tx('roles.gotthard-heinrici'),
        'georg-von-kuchler': tx('roles.georg-von-kuchler'),
        'fedor-von-bock': tx('roles.fedor-von-bock'),
        'karl-adolf-hollidt': tx('roles.karl-adolf-hollidt'),
        'gunther-von-kluge': tx('roles.gunther-von-kluge'),
        'ferdinand-schorner': tx('roles.ferdinand-schorner'),
        'josef-harpe': tx('roles.josef-harpe'),
        'lothar-rendulic': tx('roles.lothar-rendulic'),
        'gerd-von-rundstedt': tx('roles.gerd-von-rundstedt'),
        'ewald-von-kleist': tx('roles.ewald-von-kleist'),
        'johannes-friessner': tx('roles.johannes-friessner'),
        'otto-wohler': tx('roles.otto-wohler'),
        'ion-antonescu': tx('roles.ion-antonescu'),
    };

    // Words a newcomer may not know (the briefs and the events).
    const glossary = [
        { term: tx('glossary.0.term'), gloss: tx('glossary.0.gloss'), href: null },
        { term: tx('glossary.1.term'), gloss: tx('glossary.1.gloss'), href: null },
        { term: tx('glossary.2.term'), gloss: tx('glossary.2.gloss'), href: null },
        { term: tx('glossary.3.term'), gloss: tx('glossary.3.gloss'), href: null },
        { term: tx('glossary.4.term'), gloss: tx('glossary.4.gloss'), href: T('stavka') },
        { term: tx('glossary.5.term'), gloss: tx('glossary.5.gloss'), href: T('stavka') },
        { term: tx('glossary.6.term'), gloss: tx('glossary.6.gloss'), href: T('stavka') },
        { term: tx('glossary.7.term'), gloss: tx('glossary.7.gloss'), href: null },
        { term: tx('glossary.8.term'), gloss: tx('glossary.8.gloss'), href: null },
        { term: tx('glossary.9.term'), gloss: tx('glossary.9.gloss'), href: T('blitzkrieg') },
        { term: tx('glossary.10.term'), gloss: tx('glossary.10.gloss'), href: null },
        { term: tx('glossary.11.term'), gloss: tx('glossary.11.gloss'), href: null },
        // A rule's word (rule: true): in the help's 말뜻, never underlined in a story.
        { term: tx('glossary.12.term'), gloss: tx('glossary.12.gloss'), href: null, rule: true },
        { term: tx('glossary.13.term'), gloss: tx('glossary.13.gloss'), href: null },
        { term: tx('glossary.14.term'), gloss: tx('glossary.14.gloss'), href: T('soviet-evacuation-1941') },
        { term: tx('glossary.15.term'), gloss: tx('glossary.15.gloss'), href: T('blocking-detachments') },
        { term: tx('glossary.16.term'), gloss: tx('glossary.16.gloss'), href: T('order-no-227') },
        { term: tx('glossary.17.term'), gloss: tx('glossary.17.gloss'), href: T('soviet-guards') },
        { term: tx('glossary.18.term'), gloss: tx('glossary.18.gloss'), href: T('deep-operation') },
        { term: tx('glossary.19.term'), gloss: tx('glossary.19.gloss'), href: T('soviet-partisan-movement') },
        { term: tx('glossary.20.term'), gloss: tx('glossary.20.gloss'), href: T('lend-lease') },
        { term: tx('glossary.21.term'), gloss: tx('glossary.21.gloss'), href: T('operation-citadel') },
        { term: tx('glossary.22.term'), gloss: tx('glossary.22.gloss'), href: T('case-blue-fall-blau') },
        { term: tx('glossary.23.term'), gloss: tx('glossary.23.gloss'), href: T('polish-government-in-exile') },
        { term: tx('glossary.24.term'), gloss: tx('glossary.24.gloss'), href: T('volkssturm') },
        { term: tx('glossary.25.term'), gloss: tx('glossary.25.gloss'), href: null },
        { term: tx('glossary.26.term'), gloss: tx('glossary.26.gloss'), href: null },
    ];

    // ── The screen's words ──
    const ui = {
        aria: { calendar: tx('ui.aria.calendar'), stats: tx('ui.aria.stats'), army: tx('ui.aria.army') },
        player: tx('ui.player'), playerUnits: tx('ui.playerUnits'), enemy: tx('ui.enemy'), enemyAll: tx('ui.enemyAll'),
        unit: tx('ui.unit'), leader: tx('ui.leader'), food: tx('ui.food'), unrest: tx('ui.unrest'),
        hud: [
            { stat: 'manpower', label: tx('ui.hud.0.label'), note: tx('ui.hud.0.note'), warnBelow: 35, warnNote: tx('ui.hud.0.warnNote'), chart: 40, chartNote: tx('ui.hud.0.chartNote') },
            { stat: 'industry', label: tx('ui.hud.1.label'), note: tx('ui.hud.1.note'), warnBelow: 45, chart: null },
            { stat: 'staff', label: tx('ui.hud.2.label'), warnBelow: 40, command: true, chart: 30, chartNote: tx('ui.hud.2.chartNote'), split: tx('ui.hud.2.split') },
        ],
        cardStats: { manpower: tx('ui.cardStats.manpower'), industry: tx('ui.cardStats.industry'), staff: tx('ui.cardStats.staff') },
        words: { strength: tx('ui.words.strength'), pressure: tx('ui.words.pressure'), perDivision: tx('ui.words.perDivision') },
        save: 'great-patriotic-war-v1-save',
        theme: 'axis', caps: { red: 'helmet', white: 'stahlhelm' },
        // Sound effects (war/ui/sound.js): CC0 recordings and our own synthesis,
        // sources in public/sounds/great-patriotic-war/CREDITS.md. No cue for the
        // enemy's turn: its own marches and blows sound right after.
        sounds: {
            base: '/sounds/great-patriotic-war/',
            cues: {
                'attack.inf': 'attack.inf-v1.mp3',
                attack: 'attack-v1.mp3',
                'attack.art': 'attack.art-v1.mp3',
                'attack.tank': 'attack.tank-v1.mp3',
                'attack.at': 'attack.at-v1.mp3',
                'feat.barrage': 'feat.barrage-v1.mp3',
                // A feat's own signal before its blow (2026-12-02): one per kind, and the arming press.
                'feat.strike': 'feat.strike-v1.mp3',
                'feat.assault': 'feat.assault-v1.mp3',
                'feat.order': 'feat.order-v1.mp3',
                'feat.brace': 'feat.brace-v1.mp3',
                'feat.sortie': 'feat.sortie-v1.mp3',
                'feat.ride': 'feat.ride-v1.mp3',
                // The commanders' own kinds share the signals nearest them (an order's
                // whistle, bolts drawn for a wait, an engine for a march, a cry for closing in).
                'feat.drive': 'feat.order-v1.mp3',
                'feat.twin': 'feat.order-v1.mp3',
                'feat.hug': 'feat.brace-v1.mp3',
                'feat.ambush': 'feat.brace-v1.mp3',
                // A night's redeployment is ordered, not charged (the whistle, 2026-12-05; it had the cavalry's call).
                'feat.regroup': 'feat.order-v1.mp3',
                // The cavalry corps' raid rides; a headquarters among its men is cheered (「붉은 전선」's muster). Both were silent.
                'feat.raid': 'feat.ride-v1.mp3',
                'feat.rally': '../civil-war/feat.muster-v1.mp3',
                'feat.close': 'feat.assault-v1.mp3',
                // (The guns' kinds fire a battery's volley of their own, not the rockets' salvo, 2026-12-05; a trail and a charge the engine; a summons the whistle; a unit that acts again the cry.)
                'feat.prep': 'feat.prep-v1.mp3',
                'feat.creep': 'feat.prep-v1.mp3',
                'feat.spoil': 'feat.prep-v1.mp3',
                'feat.direct': 'feat.direct-v1.mp3',
                'feat.trail': 'feat.trail-v1.mp3',
                'feat.charge': 'feat.charge-v1.mp3',
                'feat.parley': 'feat.parley-v1.mp3',
                'feat.again': 'feat.assault-v1.mp3',
                aim: 'aim-v1.mp3',
                fall: 'fall-v1.mp3',
                'move.tank': 'move.tank-v1.mp3',
                move: 'move-v1.mp3',
                // Infantry marches or runs, in turn (the most heard cue of all).
                'move.inf': ['move-v1.mp3', 'move.inf-v1.mp3'],
                'move.cav': 'move.cav-v1.mp3',
                air: 'air-v1.mp3',
                cover: 'cover-v1.mp3',
                arrive: 'arrive-v1.mp3',
                won: 'won-v1.mp3',
                lost: 'lost-v1.mp3',
                settle: 'settle-v1.mp3',
                // The planning table and the season's close (2026-12-05): a counter set down, a seal, an order slip slid over or picked up,
                // a signature, a telegraph's answer, guns far off as the fronts move, a flourish for the medal, a page, a drum roll, the war's end.
                alloc: 'alloc-v1.mp3',
                commissar: 'commissar-v1.mp3',
                play: 'play-v1.mp3',
                // Cards that send arms sound as those arms (2026-12-06): the air army a formation's engines passing (air-v1 drops bombs, cover-v1 fires)
                // its engines overhead, the tank army its tracks; the rest the paper.
                'play.airarmy': 'play.airarmy-v1.mp3',
                'play.tankarmy': 'move.tank-v1.mp3',
                unplay: 'unplay-v1.mp3',
                choose: 'choose-v1.mp3',
                respond: 'respond-v1.mp3',
                fronts: 'fronts-v1.mp3',
                medal: 'medal-v1.mp3',
                next: 'next-v1.mp3',
                battle: 'battle-v1.mp3',
                'end.won': 'end.won-v1.mp3',
                'end.lost': 'end.lost-v1.mp3',
                weather: 'weather-v1.mp3',
                water: 'water-v1.mp3',
                // Rifles thrown down; the fighters meeting over the Kuban (2026-12-05).
                surrender: 'surrender-v1.mp3',
                // The ring shut on the enemy, the alarm for our own cut off, an empty tin for hunger, a shout behind the enemy's line (2026-12-05).
                cut: 'cut-v1.mp3',
                'cut.mine': 'cut.mine-v1.mp3',
                starve: 'starve-v1.mp3',
                turned: 'turned-v1.mp3',
                dogfight: 'dogfight-v1.mp3',
            },
        },
        medal: {
            name: tx('ui.medal.name'), short: tx('ui.medal.short'),
            rule: tx('ui.medal.rule'),
            note: tx('ui.medal.note'),
        },
        merits: { quick: tx('ui.merits.quick'), whole: tx('ui.merits.whole') },
        coach: { stats: tx('ui.coach.stats') },
        // The sorts' names (ARMS). The horse is named as the civil war's is.
        kinds: {
            tank: tx('ui.kinds.tank'), at: tx('ui.kinds.at'), dragoon: tx('ui.kinds.dragoon'),
            hq: tx('ui.kinds.hq'), garrison: tx('ui.kinds.garrison'), motor: tx('ui.kinds.motor'), ski: tx('ui.kinds.ski'), heavy: tx('ui.kinds.heavy'),
            heavyart: tx('ui.kinds.heavyart'), rocket: tx('ui.kinds.rocket'), longart: tx('ui.kinds.longart'), turret: tx('ui.kinds.turret'),
        },
        kindLinks: { tank: T('tanks-eastern-front'), heavy: T('tanks-eastern-front'), at: T('anti-tank-gun'), dragoon: T('red-army-cavalry'), strike: T('il-2-shturmovik') },
        // What a commander is like, in a line under his name on his unit's card:
        // the trait his feat is drawn from.
        characters: {
            zhukov: tx('ui.characters.zhukov'),
            chuikov: tx('ui.characters.chuikov'),
            'mikhail-katukov': tx('ui.characters.mikhail-katukov'),
            'nikolai-vatutin': tx('ui.characters.nikolai-vatutin'),
            'pavel-rotmistrov': tx('ui.characters.pavel-rotmistrov'),
            'konstantin-rokossovsky': tx('ui.characters.konstantin-rokossovsky'),
            'alexander-rodimtsev': tx('ui.characters.alexander-rodimtsev'),
            'pavel-batov': tx('ui.characters.pavel-batov'),
            'pavel-rybalko': tx('ui.characters.pavel-rybalko'),
            'erhard-raus': tx('ui.characters.erhard-raus'),
            'mihail-lascar': tx('ui.characters.mihail-lascar'),
            'adolf-hamann': tx('ui.characters.adolf-hamann'),
            'helmuth-weidling': tx('ui.characters.helmuth-weidling'),
            'wilhelm-mohnke': tx('ui.characters.wilhelm-mohnke'),
        },
    };

    // ── The campaign's rules (war/engine.js; schema in dev_docs/war-engine.md) ──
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

    // Stats (0–100) and supply. Manpower: the people left to put in the
    // line (the war cost the Union some 27 million lives); industry: what
    // the works turn out; staff: how well the Stavka and its generals
    // work together. Supply each season: 6, one more per 10 industry,
    // cards. A sent army uses 1, one in reserve half.
    const UPKEEP = 3;
    const economy = {
        stats: { manpower: { start: 70, min: 10 }, industry: { start: 60, min: 20 }, staff: { start: 50, min: 15 } },
        food: { start: 8, base: 6, per: ['industry', 10], fed: 0.5, hunger: 0.75, desert: 6, reserveEats: 0.5 },
        policies: [
            { flag: 'evacuated', label: tx('economy.policies.0.label'), when: { turn: ['general', 'blau', 'stalingrad', 'uranus', 'kursk'] }, each: { industry: 5 } },
        ],
        settleOrder: ['manpower', 'staff', 'cities', 'industry'],
        upkeep: [
            { label: tx('economy.upkeep.0.label'), each: { manpower: -UPKEEP }, note: tx('economy.upkeep.0.note', UPKEEP) },
            { when: { turn: ['barbarossa', 'typhoon'] }, label: tx('economy.upkeep.1.label'), each: { industry: -6 }, note: tx('economy.upkeep.1.note') },
            { when: { stat: ['manpower', '<', 25] }, label: tx('economy.upkeep.2.label'), each: { staff: -3 }, note: tx('economy.upkeep.2.note') },
        ],
    };
    const command = { stat: 'staff', tiers: [[70, 4], [40, 3], [20, 2], [0, 1]], note: tx('command.note') };
    const leaders = {
        strength: 1.5,
        fewer: [{ when: { stat: ['staff', '<', 30] }, n: 1, note: tx('leaders.fewer.0.note') }],
        // The Stavka's representatives by name (engine.js
        // personOf). The seasons each served as a representative or
        // coordinator of fronts; where the owner's table left the last
        // seasons short of seats, Timoshenko and Novikov are carried into
        // 1945 on their own record (great-patriotic-war-game.md 5절 판 13).
        people: {
            'lev-mekhlis': {
                who: [tx('leaders.people.lev-mekhlis.who.0'), 'lev-mekhlis'], turns: ['general', 'blau'], strength: 1.5, pin: { front: 'caucasus' },
                lost: { staff: -5 }, lostLabel: tx('leaders.people.lev-mekhlis.lostLabel'), lostNote: tx('leaders.people.lev-mekhlis.lostNote'),
                brief: tx('leaders.people.lev-mekhlis.brief'), pinNote: tx('leaders.people.lev-mekhlis.pinNote'),
                text: tx('leaders.people.lev-mekhlis.text'),
            },
            zhukov: {
                who: [tx('leaders.people.zhukov.who.0'), 'zhukov'], turns: ['typhoon', 'general', 'blau', 'stalingrad', 'uranus', 'kursk', 'dnieper', 'korsun', 'bagration'],
                strength: 3, stats: { manpower: -2 }, brief: tx('leaders.people.zhukov.brief'),
                text: tx('leaders.people.zhukov.text'),
            },
            vasilevsky: {
                who: [tx('leaders.people.vasilevsky.who.0'), 'vasilevsky'], turns: ['stalingrad', 'uranus', 'kursk', 'dnieper', 'korsun', 'bagration', 'vistula', 'berlin'],
                strength: 1, unlead: true, brief: tx('leaders.people.vasilevsky.brief'),
                text: tx('leaders.people.vasilevsky.text'),
            },
            timoshenko: {
                who: [tx('leaders.people.timoshenko.who.0'), 'timoshenko'], turns: ['barbarossa', 'typhoon', 'general', 'blau', 'korsun', 'bagration', 'vistula', 'berlin'],
                strength: 1, cushion: 1, brief: tx('leaders.people.timoshenko.brief'),
                text: tx('leaders.people.timoshenko.text'),
            },
            voroshilov: {
                who: [tx('leaders.people.voroshilov.who.0'), 'voroshilov'], turns: ['barbarossa', 'typhoon', 'uranus', 'kursk', 'dnieper'],
                strength: 0.5, at: { north: 2 }, brief: tx('leaders.people.voroshilov.brief'),
                text: tx('leaders.people.voroshilov.text'),
            },
            'nikolai-voronov': {
                who: [tx('leaders.people.nikolai-voronov.who.0'), 'nikolai-voronov'], turns: ['stalingrad', 'uranus', 'kursk'],
                strength: 1, arms: { art: 1 }, brief: tx('leaders.people.nikolai-voronov.brief'),
                text: tx('leaders.people.nikolai-voronov.text'),
            },
            'alexander-novikov': {
                who: [tx('leaders.people.alexander-novikov.who.0'), 'alexander-novikov'], turns: ['general', 'blau', 'stalingrad', 'uranus', 'kursk', 'dnieper', 'korsun', 'bagration', 'vistula', 'berlin'],
                strength: 1, cards: { airarmy: 2 }, brief: tx('leaders.people.alexander-novikov.brief'),
                text: tx('leaders.people.alexander-novikov.text'),
            },
        },
    };
    // An army's quality: the Red Army learns the war.
    const quality = { base: 0.75, mods: [{ when: { turnMin: 2 }, add: 0.1 }, { when: { turnMin: 5 }, add: 0.1 }, { when: { turnMin: 7 }, add: 0.1 }] };
    const mobilize = {
        min: 3, minLabel: tx('mobilize.minLabel'),
        sources: [
            { stat: 'manpower', base: 60, per: 10, label: tx('mobilize.sources.0.label') },
            { from: 'deserted', label: tx('mobilize.sources.1.label') },
            { fallen: 'north', n: -1, label: tx('mobilize.sources.2.label') },
            { from: 'captured', label: tx('mobilize.sources.3.label') },
            { from: 'encircled', label: tx('mobilize.sources.4.label') },
            { when: { flag: 'kievSaved', turn: 'typhoon' }, n: 2, label: tx('mobilize.sources.5.label') },
        ],
    };
    const unrest = { levels: [], note: '' };
    const outcome = { step: 3, slack: 1, momentum: 2, pursuit: 2, chase: 2, transfer: 0.5, standing: 1, standingFrom: 2, standingMax: 3 };
    const spoils = { food: 2, max: 2 };
    // The season's fronts, by the net of the cities they gained or lost, move the stats once a season.
    const frontMoves = { gained: { manpower: 1, label: tx('frontMoves.gained.label') }, lost: { industry: -2, label: tx('frontMoves.lost.label') } };
    const verdict = { behind: { staff: -3, label: tx('verdict.behind.label'), note: tx('verdict.behind.note') } };

    const modifiers = [
        { front: 'west', when: { turn: 'typhoon', flag: 'kievSaved' }, pressure: 4, label: tx('modifiers.0.label') },
        // Reserves spent in the line in October are not there
        // for December's counterstroke. (Kiev given up was tried at +5 and
        // +6 on Typhoon: under the rehearsal's plan one point more loses a
        // city before Moscow and then the war, so it stays at +4.)
        { front: 'west', when: { turn: 'general', noFlag: 'reservesKept' }, strength: -4, label: tx('modifiers.1.label') },
        { front: 'west', when: { turn: 'typhoon', choice: 'commit' }, strength: 3, label: tx('modifiers.2.label') },
        { front: 'west', when: { turn: 'general', choice: 'concentrate' }, strength: 4, label: tx('modifiers.3.label') },
        // −1, not −2: −2 on both lost Leningrad under any plan (the north was
        // short by 1.7 with every division there), so Zhukov's answer cost
        // the city outright; −1 makes it a trade (war-campaign.js --plan=rehearsal).
        { fronts: ['north', 'southwest'], when: { turn: 'general', choice: 'concentrate' }, strength: -1, label: tx('modifiers.4.label') },
        { front: 'south', when: { turn: 'blau', choice: 'defend' }, pressure: -3, label: tx('modifiers.5.label') },
        { front: 'south', when: { turn: 'stalingrad', choice: 'feed' }, strength: 3, label: tx('modifiers.6.label') },
        { front: 'south', when: { turn: 'uranus', noFlag: 'uranusReady' }, strength: -4, label: tx('modifiers.7.label') },
        { front: 'southwest', when: { turn: 'uranus', choice: 'halt' }, strength: 4, label: tx('modifiers.8.label') },
        { fronts: ['south', 'caucasus'], when: { turn: 'uranus', choice: 'halt' }, strength: -2, label: tx('modifiers.9.label') },
        { front: 'southwest', when: { turn: 'bagration', flag: 'southMain' }, strength: 3, label: tx('modifiers.10.label') },
        { front: 'west', when: { turn: 'bagration', flag: 'southMain' }, pressure: 5, label: tx('modifiers.11.label') },
        { front: 'west', when: { turn: 'bagration', choice: 'one' }, strength: -2, label: tx('modifiers.12.label') },
        { front: 'south', when: { turn: 'vistula', choice: 'five' }, strength: 3, label: tx('modifiers.13.label') },
        { front: 'west', when: { turn: 'berlin', choice: 'dash' }, strength: -4, label: tx('modifiers.14.label') },
    ];
    const extraThreats = [];
    const scoring = {
        stars: [
            { id: 'berlin', label: tx('scoring.stars.berlin.label'), when: { won: true } },
            { id: 'history', label: tx('scoring.stars.history.label'), when: { historyDiff: ['>=', 0] } },
            { id: 'manpower', label: tx('scoring.stars.manpower.label'), when: { stat: ['manpower', '>=', 40] } },
        ],
        won: { kicker: tx('scoring.won.kicker'), title: tx('scoring.won.title'), text: tx('scoring.won.text') },
        stalled: { kicker: tx('scoring.stalled.kicker'), title: tx('scoring.stalled.title'), text: tx('scoring.stalled.text') },
    };
    const epilogue = {
        title: tx('epilogue.title'),
        scene: { picture: 'victory-parade' },
        texts: [
            { when: { stat: ['manpower', '>=', 55] }, text: tx('epilogue.texts.0.text') },
            { when: { stat: ['manpower', '>=', 40] }, text: tx('epilogue.texts.1.text') },
            { text: tx('epilogue.texts.2.text') },
        ],
        links: [[tx('epilogue.links.0.0'), E('great-patriotic-war')], [tx('epilogue.links.1.0'), E('yalta-potsdam')], [tx('epilogue.links.2.0'), T('cult-of-the-great-patriotic-war')], [tx('epilogue.links.3.0'), D_('khrushchev-secret-speech-1956')]],
    };

    const promo = {
        pitch: tx('promo.pitch'),
        picture: 'cover',
        events: ['great-patriotic-war'],
        battles: {
            yelnya: { picture: 'yelnya', pitch: tx('promo.battles.yelnya.pitch') },
            moscow: { picture: 'moscow-counter', pitch: tx('promo.battles.moscow.pitch') },
            stalingrad: { picture: 'order227', events: ['stalingrad'], terms: ['hugging-the-enemy'], pitch: tx('promo.battles.stalingrad.pitch') },
            uranus: { picture: 'uranus', terms: ['operation-uranus'], pitch: tx('promo.battles.uranus.pitch') },
            kursk: { picture: 'kursk', events: ['battle-of-kursk'], terms: ['operation-citadel', 'battle-of-prokhorovka'], pitch: tx('promo.battles.kursk.pitch') },
            bagration: { picture: 'bagration', terms: ['operation-bagration'], pitch: tx('promo.battles.bagration.pitch') },
            kiev: { picture: 'dnieper', events: ['battle-of-the-dnieper'], pitch: tx('promo.battles.kiev.pitch') },
            berlin: { picture: 'berlin', events: ['battle-of-berlin'], pitch: tx('promo.battles.berlin.pitch') },
            kuban: { picture: 'kuban', pitch: tx('promo.battles.kuban.pitch') },
            kharkov: { picture: 'kharkov1942', terms: ['second-battle-of-kharkov', 'barvenkovo-salient'], pitch: tx('promo.battles.kharkov.pitch') },
            vyazma: { picture: 'general-offensive', terms: ['rzhev'], pitch: tx('promo.battles.vyazma.pitch') },
            korsun: { picture: 'korsun', pitch: tx('promo.battles.korsun.pitch') },
            budapest: { picture: 'budapest', pitch: tx('promo.battles.budapest.pitch') },
        },
    };

    const rehearsal = { lead: ['reserve'], skip: ['militia', 'pause', 'labour'], guard: { stat: 'manpower', min: 30 }, spread: true };

    // The air battle over the Kuban (April–June 1943), fought
    // before Kursk in the same season (the turn's `prelude`, engine.js): the
    // 56th Army goes for Krymskaya under the heaviest sky of the war so far,
    // and who holds the air decides whether it gets there. Pokryshkin's
    // regiment and the night bombers of the 46th Guards are its aces. A win
    // (`wins`) sends a second attack wing to Kursk.
    const kuban = {
        id: 'kuban', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'caucasus', final: false, prisoners: true, wins: 'kubanWon',
        scene: { picture: 'kuban' }, title: tx('kuban.title'), date: tx('kuban.date'), settle: tx('kuban.settle'), board: tx('kuban.board'), enemyName: tx('kuban.enemyName'),
        legend: [['steppe', tx('kuban.legend.0.1')], ['marsh', tx('kuban.legend.1.1')], ['hill', tx('kuban.legend.2.1')], ['trench', tx('kuban.legend.3.1')], ['town', tx('kuban.legend.4.1')]],
        map: ['..t.t.m..', '.Kt.t....', '.Kt.th...', '..t.t....', '..tht....', '..t.t.m..', '.........'],
        terrain: {
            '.': { name: tx('kuban.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' }, m: { name: tx('kuban.terrain.m.name'), cost: 2, def: 0, cls: 'marsh' }, h: { name: tx('kuban.terrain.h.name'), cost: 1, def: 1, cls: 'hill' },
            t: { name: tx('kuban.terrain.t.name'), cost: 2, def: 2, fort: 'belt', cls: 'trench' }, K: { name: tx('kuban.terrain.K.name'), cost: 1, def: 1, cls: 'town' },
        },
        goals: [{ at: [1, 1], name: tx('kuban.goals.0.name') }], towns: [[tx('kuban.towns.0.0'), 1, 1]], places: [], areas: [],
        turnLimit: 6, lines: {}, sectors: {}, supply: { player: [[2, 8], [3, 8], [4, 8]], enemy: [[1, 0], [2, 0], [3, 0]] },
        sky: 2, skyWing: { name: tx('kuban.skyWing.name'), sub: 'Bf 109', hp: 4 },
        air: { turns: [1, 2, 3, 4, 5, 6], units: ['q55', 'q383', 'q61', 'qtk'], atk: 3, name: tx('kuban.air.name'), sub: tx('kuban.air.sub') },
        wings: [
            { id: 'w16g', name: tx('kuban.wings.w16g.name'), sub: tx('kuban.wings.w16g.sub'), kind: 'fighter', hp: 3, ace: { id: 'kuban-stairs', name: tx('kuban.wings.w16g.ace.name'), kind: 'stairs', who: [tx('kuban.wings.w16g.ace.who.0'), 'alexander-pokryshkin'],
                text: tx('kuban.wings.w16g.ace.text'),
                history: tx('kuban.wings.w16g.ace.history') } },
            { id: 'w230', name: tx('kuban.wings.w230.name'), sub: 'Il-2', kind: 'strike', hp: 4, atk: 4 },
            { id: 'w46', name: tx('kuban.wings.w46.name'), sub: tx('kuban.wings.w46.sub'), kind: 'strike', hp: 5, atk: 3, ace: { id: 'night-witches', name: tx('kuban.wings.w46.ace.name'), kind: 'night', who: [tx('kuban.wings.w46.ace.who.0'), 'yevdokiya-bershanskaya'],
                text: tx('kuban.wings.w46.ace.text'),
                history: tx('kuban.wings.w46.ace.history') } },
            // Rechkalov's flight of the same regiment flies beside
            // Pokryshkin's (the regiment's planes are split between the two).
            { id: 'wrech', name: tx('kuban.wings.wrech.name'), sub: tx('kuban.wings.wrech.sub'), kind: 'fighter', hp: 2, ace: { id: 'nineteen', name: tx('kuban.wings.wrech.ace.name'), kind: 'tally', cut: 1, who: [tx('kuban.wings.wrech.ace.who.0'), 'grigory-rechkalov'],
                text: tx('kuban.wings.wrech.ace.text'),
                history: tx('kuban.wings.wrech.ace.history') } },
        ],
        units: [
            { id: 'q55', tag: tx('kuban.units.q55.tag'), side: 'red', name: tx('kuban.units.q55.name'), sub: tx('kuban.units.q55.sub'), kind: 'inf', at: [1, 6], hp: 10, atk: 5, def: 3, lead: true, look: 'helmet' },
            { id: 'q383', tag: tx('kuban.units.q383.tag'), side: 'red', name: tx('kuban.units.q383.name'), sub: tx('kuban.units.q383.sub'), kind: 'inf', at: [2, 6], hp: 10, atk: 5, def: 2, look: 'helmet' },
            { id: 'q61', tag: tx('kuban.units.q61.tag'), side: 'red', name: tx('kuban.units.q61.name'), sub: tx('kuban.units.q61.sub'), kind: 'inf', at: [3, 6], hp: 9, atk: 5, def: 2, look: 'helmet' },
            { id: 'q2g', tag: tx('kuban.units.q2g.tag'), side: 'red', name: tx('kuban.units.q2g.name'), sub: tx('kuban.units.q2g.sub'), kind: 'inf', at: [4, 7], hp: 10, atk: 5, def: 3, look: 'helmet' },
            { id: 'qtk', tag: tx('kuban.units.qtk.tag'), side: 'red', name: tx('kuban.units.qtk.name'), sub: tx('kuban.units.qtk.sub'), kind: 'tank', at: [3, 7], hp: 9, atk: 6, def: 3 },
            { id: 'qart', tag: tx('kuban.units.qart.tag'), side: 'red', name: tx('kuban.units.qart.name'), sub: tx('kuban.units.qart.sub'), kind: 'heavyart', at: [2, 8], hp: 7, atk: 5, def: 1 },
            { id: 'j101', tag: tx('kuban.units.j101.tag'), side: 'axis', name: tx('kuban.units.j101.name'), sub: tx('kuban.units.j101.sub'), kind: 'inf', at: [1, 2], hp: 10, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'j97a', tag: tx('kuban.units.j97a.tag'), side: 'axis', name: tx('kuban.units.j97a.name'), sub: tx('kuban.units.j97a.sub'), kind: 'inf', at: [2, 2], hp: 10, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'j97b', tag: tx('kuban.units.j97b.tag'), side: 'axis', name: tx('kuban.units.j97b.name'), sub: tx('kuban.units.j97b.sub'), kind: 'inf', at: [3, 2], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'jro', tag: tx('kuban.units.jro.tag'), side: 'axis', name: tx('kuban.units.jro.name'), sub: tx('kuban.units.jro.sub'), kind: 'inf', at: [4, 2], hp: 8, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'jgar', tag: tx('kuban.units.jgar.tag'), side: 'axis', name: tx('kuban.units.jgar.name'), sub: tx('kuban.units.jgar.sub'), kind: 'garrison', at: [1, 1], hp: 13, atk: 5, def: 4, role: 'hold' },
            { id: 'j9a', tag: tx('kuban.units.j9a.tag'), side: 'axis', name: tx('kuban.units.j9a.name'), sub: tx('kuban.units.j9a.sub'), kind: 'inf', at: [1, 4], hp: 10, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'j9b', tag: tx('kuban.units.j9b.tag'), side: 'axis', name: tx('kuban.units.j9b.name'), sub: tx('kuban.units.j9b.sub'), kind: 'inf', at: [3, 4], hp: 10, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'jart', tag: tx('kuban.units.jart.tag'), side: 'axis', name: tx('kuban.units.jart.name'), sub: tx('kuban.units.jart.sub'), kind: 'heavyart', at: [2, 1], hp: 6, atk: 5, def: 1, role: 'hold' },
            { id: 'jstg', tag: tx('kuban.units.jstg.tag'), side: 'axis', name: tx('kuban.units.jstg.name'), sub: tx('kuban.units.jstg.sub'), kind: 'heavy', at: [2, 0], hp: 10, atk: 6, def: 3, role: 'field', reach: 3, wake: 2 },
        ],
        voices: [
            { when: 'start', unit: ['q55'], who: [tx('kuban.voices.start.who.0'), 'alexander-pokryshkin'], text: tx('kuban.voices.start.text') },
        ],
        summary: tx('kuban.summary'),
        brief: [
            tx('kuban.brief.0'),
            tx('kuban.brief.1'),
        ],
        mission: {
            result: [
                [tx('kuban.mission.result.0.0'), tx('kuban.mission.result.0.1')],
            ],
            board: [
                [tx('kuban.mission.board.0.0'), [tx('kuban.mission.board.0.1.0'), tx('kuban.mission.board.0.1.1')]],
                [tx('kuban.mission.board.1.0'), tx('kuban.mission.board.1.1')],
                [tx('kuban.mission.board.2.0'), tx('kuban.mission.board.2.1')],
            ],
        },
        history: tx('kuban.history'),
        // What the win carries on, a card under the won board's verdict (def.gain: { title, lines }).
        gain: { title: tx('kuban.gain.title'), lines: [tx('kuban.gain.lines.0'), tx('kuban.gain.lines.1')] },
    };

    // Two battles history lost, in the seasons that had none.
    // Each pays only a win (reward.wonBy); lost, the season goes as it did.
    //
    // Kharkov, 12–28 May 1942 (the fork's 「공세를 승인한다」): the
    // Southwestern Front goes for Kharkov from the Stary Saltov bridgehead
    // and from the Barvenkovo salient. The Donets runs down column 7 and
    // turns south-east; the salient lies west of it and is fed over two
    // crossings (Savintsy, Izyum), which are its posts: with a German on
    // both the battle is lost. From turn 3 Kleist comes from the south for
    // them: the tank corps go for Kharkov or turn to hold the neck.
    const kharkov = {
        id: 'kharkov', sides: SIDES, kinds: ARMS, ground: 'summer', front: 'southwest', final: false, prisoners: true, when: { choice: 'attack' },
        scene: { picture: 'kharkov1942' },
        title: tx('kharkov.title'), date: tx('kharkov.date'),
        settle: tx('kharkov.settle'), board: tx('kharkov.board'), enemyName: tx('kharkov.enemyName'),
        pushNote: tx('kharkov.pushNote'),
        legend: [['steppe', tx('kharkov.legend.0.1')], ['forest', tx('kharkov.legend.1.1')], ['trench', tx('kharkov.legend.2.1')], ['river', tx('kharkov.legend.3.1')], ['crossing', tx('kharkov.legend.4.1')], ['town', tx('kharkov.legend.5.1')], ['city', tx('kharkov.legend.6.1')]],
        reward: { wonBy: 3 },
        stakes: tx('kharkov.stakes'),
        supply: { player: [[1, 12], [5, 12]], enemy: [[2, 0], [0, 2], [4, 0], [9, 8], [9, 2]] },
        map: [
            '.....t..~....',
            '.....t..x....',
            '.KK..t..~....',
            '..M..f.C~....',
            '.tttf...B~...',
            '.tttttt..x...',
            'G.........x~~',
            '.f..L....Vf..',
            '.............',
            '.............',
        ],
        voices: [
            { when: 'start', unit: ['h21t', 'h411'], who: [tx('kharkov.voices.start.who.0'), 'timoshenko'], text: tx('kharkov.voices.start.text') },
            { when: 'start', unit: ['hkh', 'h294'], by: 'ags', who: [tx('kharkov.voices.start.who.0#2'), 'friedrich-paulus'], text: tx('kharkov.voices.start.text#2') },
            { when: 'turn:3', unit: ['k14p', 'k16p'], by: 'ags', text: tx('kharkov.voices.turn_3.text') },
            { when: 'turn:3', unit: ['h9a', 'h9b', 'h5c'], who: [tx('kharkov.voices.turn_3.who.0'), 'vasilevsky'], text: tx('kharkov.voices.turn_3.text#2') },
            { when: 'cut', unit: ['h21t', 'h23t', 'h411', 'h13g'], face: 'red-soldier-42', text: tx('kharkov.voices.cut.text') },
            { when: 'goal', unit: ['h21t', 'h23t', 'h411', 'h266', 'h13g', 'h226'], face: 'red-soldier-42', text: tx('kharkov.voices.goal.text') },
        ],
        goals: [{ at: [2, 1], name: tx('kharkov.goals.0.name') }],
        protect: [{ at: [5, 9], name: tx('kharkov.protect.0.name') }, { at: [6, 10], name: tx('kharkov.protect.1.name') }],
        breach: 2,
        towns: [[tx('kharkov.towns.0.0'), 2, 1], [tx('kharkov.towns.1.0'), 3, 2], [tx('kharkov.towns.2.0'), 3, 7], [tx('kharkov.towns.3.0'), 4, 8], [tx('kharkov.towns.4.0'), 6, 0], [tx('kharkov.towns.5.0'), 7, 4], [tx('kharkov.towns.6.0'), 7, 9]],
        places: [[tx('kharkov.places.0.0'), 3, 8.4], [tx('kharkov.places.1.0'), 1, 8.9], [tx('kharkov.places.2.0'), 2, 0.4], [tx('kharkov.places.3.0'), 9, 10]],
        areas: [{ name: tx('kharkov.areas.0.name'), tiles: [[6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7], [6, 8], [6, 9], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7], [7, 8], [7, 9], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6], [8, 7], [8, 8], [8, 9], [5, 6], [5, 7], [5, 8]] }],
        turnLimit: 7,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('kharkov.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('kharkov.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            t: { name: tx('kharkov.terrain.t.name'), cost: 2, def: 2, fort: 'kharkov', cls: 'trench' },
            '~': { name: tx('kharkov.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            x: { name: tx('kharkov.terrain.x.name'), cost: 3, def: -1, cls: 'crossing' },
            K: { name: tx('kharkov.terrain.K.name'), cost: 1, def: 2, cls: 'city' },
            M: { name: tx('kharkov.terrain.M.name'), cost: 1, def: 1, cls: 'town' },
            C: { name: tx('kharkov.terrain.C.name'), cost: 1, def: 1, cls: 'town' },
            B: { name: tx('kharkov.terrain.B.name'), cost: 1, def: 1, cls: 'town' },
            G: { name: tx('kharkov.terrain.G.name'), cost: 1, def: 1, cls: 'town' },
            L: { name: tx('kharkov.terrain.L.name'), cost: 1, def: 1, cls: 'town' },
            V: { name: tx('kharkov.terrain.V.name'), cost: 1, def: 1, cls: 'town' },
        },
        air: { turns: [3, 4, 5, 6], units: ['h9a', 'h9b', 'h5c', 'h57', 'h23t', 'h21t'], atk: 2, name: tx('kharkov.air.name') },
        wings: [
            { id: 'hwf', name: tx('kharkov.wings.hwf.name'), sub: tx('kharkov.wings.hwf.sub'), kind: 'fighter', hp: 3, card: 'airarmy' },
        ],
        units: [
            { id: 'h13g', tag: tx('kharkov.units.h13g.tag'), side: 'red', name: tx('kharkov.units.h13g.name'), sub: tx('kharkov.units.h13g.sub'), kind: 'inf', at: [1, 6], hp: 10, atk: 5, def: 3, lead: true, look: 'helmet' },
            { id: 'h175', tag: '175', side: 'red', name: tx('kharkov.units.h175.name'), sub: tx('kharkov.units.h175.sub'), kind: 'inf', at: [0, 6], hp: 10, atk: 5, def: 3, look: 'helmet' },
            { id: 'h226', tag: '226', side: 'red', name: tx('kharkov.units.h226.name'), sub: tx('kharkov.units.h226.sub'), kind: 'inf', at: [2, 6], hp: 10, atk: 5, def: 3, look: 'helmet' },
            { id: 'h3gc', tag: tx('kharkov.units.h3gc.tag'), side: 'red', name: tx('kharkov.units.h3gc.name'), sub: tx('kharkov.units.h3gc.sub'), kind: 'dragoon', at: [1, 7], hp: 8, atk: 5, def: 2, need: 2 },
            { id: 'hna', tag: tx('kharkov.units.hna.tag'), side: 'red', name: tx('kharkov.units.hna.name'), kind: 'art', at: [0, 7], hp: 7, atk: 5, def: 1 },
            { id: 'h411', tag: '411', side: 'red', name: tx('kharkov.units.h411.name'), sub: tx('kharkov.units.h411.sub'), kind: 'inf', at: [6, 3], hp: 10, atk: 5, def: 3, lead: true, look: 'helmet' },
            { id: 'h266', tag: '266', side: 'red', name: tx('kharkov.units.h266.name'), sub: tx('kharkov.units.h266.sub'), kind: 'inf', at: [6, 4], hp: 10, atk: 5, def: 3, look: 'helmet' },
            { id: 'h6c', tag: tx('kharkov.units.h6c.tag'), side: 'red', name: tx('kharkov.units.h6c.name'), sub: tx('kharkov.units.h6c.sub'), kind: 'dragoon', at: [6, 2], hp: 8, atk: 5, def: 2 },
            { id: 'hsa', tag: tx('kharkov.units.hsa.tag'), side: 'red', name: tx('kharkov.units.hsa.name'), kind: 'art', at: [7, 4], hp: 7, atk: 6, def: 1,
                feat: { id: 'hour-of-guns', name: tx('kharkov.units.hsa.feat.name'), kind: 'prep', dmg: 2, text: tx('kharkov.units.hsa.feat.text'), history: tx('kharkov.units.hsa.feat.history') } },
            { id: 'h21t', tag: tx('kharkov.units.h21t.tag'), side: 'red', name: tx('kharkov.units.h21t.name'), sub: tx('kharkov.units.h21t.sub'), kind: 'tank', at: [7, 3], hp: 10, atk: 6, def: 3 },
            { id: 'h23t', tag: tx('kharkov.units.h23t.tag'), side: 'red', name: tx('kharkov.units.h23t.name'), sub: tx('kharkov.units.h23t.sub'), kind: 'tank', at: [7, 5], hp: 10, atk: 6, def: 3 },
            { id: 'h57', tag: tx('kharkov.units.h57.tag'), side: 'red', name: tx('kharkov.units.h57.name'), sub: tx('kharkov.units.h57.sub'), kind: 'inf', at: [8, 3], hp: 9, atk: 5, def: 3, look: 'helmet' },
            { id: 'h9a', tag: tx('kharkov.units.h9a.tag'), side: 'red', name: tx('kharkov.units.h9a.name'), sub: tx('kharkov.units.h9a.sub'), kind: 'inf', at: [8, 7], hp: 9, atk: 4, def: 3, look: 'helmet' },
            { id: 'h9b', tag: tx('kharkov.units.h9b.tag'), side: 'red', name: tx('kharkov.units.h9b.name'), sub: tx('kharkov.units.h9b.sub'), kind: 'inf', at: [8, 9], hp: 9, atk: 4, def: 3, look: 'helmet' },
            { id: 'h5c', tag: tx('kharkov.units.h5c.tag'), side: 'red', name: tx('kharkov.units.h5c.name'), sub: tx('kharkov.units.h5c.sub'), kind: 'dragoon', at: [7, 8], hp: 8, atk: 5, def: 2 },
            { id: 'h2c', tag: tx('kharkov.units.h2c.tag'), side: 'red', name: tx('kharkov.units.h2c.name'), sub: tx('kharkov.units.h2c.sub'), kind: 'dragoon', at: [7, 7], hp: 8, atk: 5, def: 2, card: 'reserve' },
            { id: 'h79', tag: '79', side: 'axis', name: tx('kharkov.units.h79.name'), sub: tx('kharkov.units.h79.sub'), kind: 'inf', at: [0, 5], hp: 11, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'h294', tag: '294', side: 'axis', name: tx('kharkov.units.h294.name'), sub: tx('kharkov.units.h294.sub'), kind: 'inf', at: [1, 5], hp: 11, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'h297', tag: '297', side: 'axis', name: tx('kharkov.units.h297.name'), sub: tx('kharkov.units.h297.sub'), kind: 'inf', at: [3, 7], hp: 11, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'h71', tag: '71', side: 'axis', name: tx('kharkov.units.h71.name'), sub: tx('kharkov.units.h71.sub'), kind: 'inf', at: [2, 5], hp: 10, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'hkh', tag: tx('kharkov.units.hkh.tag'), side: 'axis', name: tx('kharkov.units.hkh.name'), sub: tx('kharkov.units.hkh.sub'), kind: 'garrison', at: [2, 1], hp: 11, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'h3p', tag: tx('kharkov.units.h3p.tag'), side: 'axis', name: tx('kharkov.units.h3p.name'), sub: tx('kharkov.units.h3p.sub'), kind: 'tank', at: [2, 3], hp: 11, atk: 7, def: 3, role: 'field', reach: 9, wake: 2 },
            { id: 'h23p', tag: tx('kharkov.units.h23p.tag'), side: 'axis', name: tx('kharkov.units.h23p.name'), sub: tx('kharkov.units.h23p.sub'), kind: 'tank', at: [3, 3], hp: 11, atk: 7, def: 3, role: 'field', reach: 9, wake: 2 },
            { id: 'h44', tag: '44', side: 'axis', name: tx('kharkov.units.h44.name'), sub: tx('kharkov.units.h44.sub'), kind: 'inf', at: [5, 6], hp: 11, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'hbal', tag: tx('kharkov.units.hbal.tag'), side: 'axis', name: tx('kharkov.units.hbal.name'), sub: tx('kharkov.units.hbal.sub'), kind: 'garrison', at: [4, 8], hp: 9, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'h108', tag: tx('kharkov.units.h108.tag'), side: 'axis', name: tx('kharkov.units.h108.name'), sub: tx('kharkov.units.h108.sub'), kind: 'inf', at: [5, 2], hp: 8, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'h62', tag: '62', side: 'axis', name: tx('kharkov.units.h62.name'), sub: tx('kharkov.units.h62.sub'), kind: 'inf', at: [5, 3], hp: 10, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'h454', tag: tx('kharkov.units.h454.tag'), side: 'axis', name: tx('kharkov.units.h454.name'), sub: tx('kharkov.units.h454.sub'), kind: 'inf', at: [5, 4], hp: 8, atk: 4, def: 2, role: 'field', reach: 1 },
            { id: 'h113', tag: '113', side: 'axis', name: tx('kharkov.units.h113.name'), sub: tx('kharkov.units.h113.sub'), kind: 'inf', at: [4, 2], hp: 10, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'h305', tag: '305', side: 'axis', name: tx('kharkov.units.h305.name'), sub: tx('kharkov.units.h305.sub'), kind: 'inf', at: [2, 2], hp: 11, atk: 6, def: 3, role: 'field', reach: 9, arrive: 3 },
            { id: 'k1m', tag: tx('kharkov.units.k1m.tag'), side: 'axis', name: tx('kharkov.units.k1m.name'), sub: tx('kharkov.units.k1m.sub'), kind: 'inf', at: [9, 6], hp: 12, atk: 6, def: 3, role: 'push', aim: [5, 9], arrive: 3 },
            { id: 'k14p', tag: tx('kharkov.units.k14p.tag'), side: 'axis', name: tx('kharkov.units.k14p.name'), sub: tx('kharkov.units.k14p.sub'), kind: 'tank', at: [9, 7], hp: 12, atk: 7, def: 3, role: 'push', aim: [6, 10], arrive: 3 },
            { id: 'k16p', tag: tx('kharkov.units.k16p.tag'), side: 'axis', name: tx('kharkov.units.k16p.name'), sub: tx('kharkov.units.k16p.sub'), kind: 'tank', at: [9, 10], hp: 12, atk: 7, def: 3, role: 'push', aim: [5, 9], arrive: 4 },
            { id: 'k60m', tag: tx('kharkov.units.k60m.tag'), side: 'axis', name: tx('kharkov.units.k60m.name'), sub: tx('kharkov.units.k60m.sub'), kind: 'motor', at: [9, 9], hp: 11, atk: 6, def: 3, role: 'push', aim: [6, 10], arrive: 4 },
        ],
        summary: tx('kharkov.summary'),
        brief: [
            tx('kharkov.brief.0'),
            tx('kharkov.brief.1'),
        ],
        mission: {
            result: [
                [tx('kharkov.mission.result.0.0'), tx('kharkov.mission.result.0.1')],
                [tx('kharkov.mission.result.1.0'), tx('kharkov.mission.result.1.1')],
            ],
            arrive: [
                [tx('kharkov.mission.arrive.0.0'), tx('kharkov.mission.arrive.0.1')],
            ],
            board: [
                [tx('kharkov.mission.board.0.0'), tx('kharkov.mission.board.0.1')],
                [tx('kharkov.mission.board.1.0'), tx('kharkov.mission.board.1.1')],
            ],
            plan: [
                [tx('kharkov.mission.plan.0.0'), [tx('kharkov.mission.plan.0.1.0'), tx('kharkov.mission.plan.0.1.1')]],
            ],
        },
        history: tx('kharkov.history'),
    };

    // Vyazma, February 1942 (the Rzhev–Vyazma offensive): Yefremov's 33rd
    // Army has gone through the gap north of Yukhnov for Vyazma, Belov's
    // cavalry has crossed the Warsaw highway from the south, the 11th
    // Cavalry Corps sits on the Smolensk road in the west, paratroops are
    // dropped between them. West is left. The 33rd Army is fed through the
    // corridor on the right edge; from turn 2 the 20th Panzer and the XII
    // Corps come from its two shoulders to shut it.
    const vyazma = {
        id: 'vyazma', sides: SIDES, kinds: ARMS, front: 'west', final: false, prisoners: true,
        scene: { picture: 'general-offensive' },
        title: tx('vyazma.title'), date: tx('vyazma.date'),
        settle: tx('vyazma.settle'), board: tx('vyazma.board'), enemyName: tx('vyazma.enemyName'), weatherCalm: tx('vyazma.weatherCalm'),
        pushNote: tx('vyazma.pushNote'),
        legend: [['snow', tx('vyazma.legend.0.1')], ['forest', tx('vyazma.legend.1.1')], ['town', tx('vyazma.legend.2.1')]],
        reward: { wonBy: 3 },
        stakes: tx('vyazma.stakes'),
        supply: { player: [[4, 11], [5, 11], [6, 11], [0, 1], [8, 2]], enemy: [[4, 0], [0, 5], [8, 8]] },
        map: [
            '.f...S..f...',
            '....f....G..',
            '.f.....f....',
            '............',
            '...V..f.....',
            '.f......f...',
            '....f.......',
            '..f...f..Y..',
            '............',
        ],
        voices: [
            { when: 'feat:across-the-highway', unit: 'v1g', who: [tx('vyazma.voices.feat_across-the-highway.who.0'), 'pavel-belov'], text: tx('vyazma.voices.feat_across-the-highway.text') },
            { when: 'feat:with-the-army', unit: 'vhq', who: [tx('vyazma.voices.feat_with-the-army.who.0'), 'mikhail-grigoryevich-yefremov'], text: tx('vyazma.voices.feat_with-the-army.text') },
            { when: 'start', unit: ['vhq', 'v113'], who: [tx('vyazma.voices.start.who.0'), 'mikhail-grigoryevich-yefremov'], text: tx('vyazma.voices.start.text') },
            { when: 'start', unit: ['v1g', 'v2g'], face: 'red-soldier-41', text: tx('vyazma.voices.start.text#2') },
            { when: 'start', unit: ['vgar', 'v5p'], by: 'agc', who: [tx('vyazma.voices.start.who.0#2'), 'walter-model'], text: tx('vyazma.voices.start.text#3') },
            { when: 'turn:2', unit: ['v20p', 'v12k'], by: 'agc', text: tx('vyazma.voices.turn_2.text') },
            { when: 'cut', unit: ['v11c', 'v1g', 'v2g', 'v113'], face: 'red-soldier-41', text: tx('vyazma.voices.cut.text') },
            { when: 'goal', unit: ['v113', 'v160', 'v338', 'v1g', 'v2g', 'v8a'], face: 'red-soldier-41', text: tx('vyazma.voices.goal.text') },
        ],
        goals: [{ at: [4, 3], name: tx('vyazma.goals.0.name') }],
        towns: [[tx('vyazma.towns.0.0'), 4, 3], [tx('vyazma.towns.1.0'), 0, 5], [tx('vyazma.towns.2.0'), 1, 9], [tx('vyazma.towns.3.0'), 7, 9]],
        places: [[tx('vyazma.places.0.0'), 4, 0.5], [tx('vyazma.places.1.0'), 0, 6], [tx('vyazma.places.2.0'), 2, 10.9], [tx('vyazma.places.3.0'), 8, 6], [tx('vyazma.places.4.0'), 8, 1.2], [tx('vyazma.places.5.0'), 5, 9]],
        areas: [{ name: tx('vyazma.areas.0.name'), tiles: [[4, 8], [4, 9], [4, 10], [5, 8], [5, 9], [5, 10], [6, 8], [6, 9], [6, 10]] }],
        turnLimit: 6,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('vyazma.terrain.dot.name'), cost: 1, def: 0, cls: 'snow' },
            f: { name: tx('vyazma.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            V: { name: tx('vyazma.terrain.V.name'), cost: 1, def: 1, cls: 'town' },
            S: { name: tx('vyazma.terrain.S.name'), cost: 1, def: 1, cls: 'town' },
            G: { name: tx('vyazma.terrain.G.name'), cost: 1, def: 1, cls: 'town' },
            Y: { name: tx('vyazma.terrain.Y.name'), cost: 1, def: 1, cls: 'town' },
        },
        units: [
            { id: 'v113', tag: '113', side: 'red', name: tx('vyazma.units.v113.name'), sub: tx('vyazma.units.v113.sub'), kind: 'inf', at: [5, 6], hp: 9, atk: 5, def: 3, lead: true, look: 'ushanka' },
            { id: 'v160', tag: '160', side: 'red', name: tx('vyazma.units.v160.name'), sub: tx('vyazma.units.v160.sub'), kind: 'inf', at: [5, 7], hp: 9, atk: 5, def: 3, look: 'ushanka' },
            { id: 'v338', tag: '338', side: 'red', name: tx('vyazma.units.v338.name'), sub: tx('vyazma.units.v338.sub'), kind: 'inf', at: [6, 6], hp: 9, atk: 5, def: 3, look: 'ushanka' },
            { id: 'vhq', tag: tx('vyazma.units.vhq.tag'), pic: 'hq', side: 'red', name: tx('vyazma.units.vhq.name'), sub: tx('vyazma.units.vhq.sub'), kind: 'hq', at: [6, 7], hp: 6, atk: 3, def: 3, person: [tx('vyazma.units.vhq.person.0'), 'mikhail-grigoryevich-yefremov'],
                feat: { id: 'with-the-army', name: tx('vyazma.units.vhq.feat.name'), kind: 'rally', heal: 2, reach: 2, text: tx('vyazma.units.vhq.feat.text'), history: tx('vyazma.units.vhq.feat.history') } },
            { id: 'v9g', tag: tx('vyazma.units.v9g.tag'), side: 'red', name: tx('vyazma.units.v9g.name'), sub: tx('vyazma.units.v9g.sub'), kind: 'inf', at: [4, 9], hp: 10, atk: 5, def: 3, card: 'guards', look: 'ushanka' },
            { id: 'v43', tag: tx('vyazma.units.v43.tag'), side: 'red', name: tx('vyazma.units.v43.name'), sub: tx('vyazma.units.v43.sub'), kind: 'inf', at: [6, 9], hp: 9, atk: 5, def: 3, look: 'ushanka' },
            { id: 'v110', tag: '110', side: 'red', name: tx('vyazma.units.v110.name'), sub: tx('vyazma.units.v110.sub'), kind: 'inf', at: [5, 10], hp: 9, atk: 5, def: 3, look: 'ushanka' },
            { id: 'vres', tag: tx('vyazma.units.vres.tag'), side: 'red', name: tx('vyazma.units.vres.name'), sub: tx('vyazma.units.vres.sub'), kind: 'inf', at: [5, 9], hp: 10, atk: 5, def: 3, card: 'reserve', look: 'ushanka' },
            { id: 'v1g', tag: tx('vyazma.units.v1g.tag'), side: 'red', name: tx('vyazma.units.v1g.name'), sub: tx('vyazma.units.v1g.sub'), kind: 'dragoon', at: [7, 3], hp: 8, atk: 5, def: 2, look: 'ushanka', person: [tx('vyazma.units.v1g.person.0'), 'pavel-belov'],
                feat: { id: 'across-the-highway', name: tx('vyazma.units.v1g.feat.name'), kind: 'raid', mv: 3, flank: 3, text: tx('vyazma.units.v1g.feat.text'), history: tx('vyazma.units.v1g.feat.history') } },
            { id: 'v2g', tag: tx('vyazma.units.v2g.tag'), side: 'red', name: tx('vyazma.units.v2g.name'), sub: tx('vyazma.units.v2g.sub'), kind: 'dragoon', at: [8, 4], hp: 8, atk: 5, def: 2, look: 'ushanka' },
            { id: 'v8a', tag: tx('vyazma.units.v8a.tag'), side: 'red', name: tx('vyazma.units.v8a.name'), sub: tx('vyazma.units.v8a.sub'), kind: 'inf', at: [7, 1], hp: 5, atk: 4, def: 2, look: 'ushanka' },
            { id: 'v4a', tag: tx('vyazma.units.v4a.tag'), side: 'red', name: tx('vyazma.units.v4a.name'), sub: tx('vyazma.units.v4a.sub'), kind: 'inf', at: [7, 7], hp: 8, atk: 5, def: 2, arrive: 4, look: 'ushanka' },
            // 「모스크바 방면 하나에 모은다」 (this season's answer) sends
            // the shells to the Western Front: guns at the corridor's mouth.
            { id: 'vart', tag: tx('vyazma.units.vart.tag'), side: 'red', name: tx('vyazma.units.vart.name'), sub: tx('vyazma.units.vart.sub'), kind: 'art', at: [4, 10], hp: 7, atk: 6, def: 1, flag: 'choice:concentrate' },
            { id: 'v11c', tag: tx('vyazma.units.v11c.tag'), side: 'red', name: tx('vyazma.units.v11c.name'), sub: tx('vyazma.units.v11c.sub'), kind: 'dragoon', at: [2, 1], hp: 7, atk: 4, def: 2, look: 'ushanka' },
            { id: 'vgar', tag: tx('vyazma.units.vgar.tag'), side: 'axis', name: tx('vyazma.units.vgar.name'), sub: tx('vyazma.units.vgar.sub'), kind: 'garrison', at: [4, 3], hp: 11, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'v5p', tag: tx('vyazma.units.v5p.tag'), side: 'axis', name: tx('vyazma.units.v5p.name'), sub: tx('vyazma.units.v5p.sub'), kind: 'inf', at: [4, 4], hp: 11, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'v3m', tag: tx('vyazma.units.v3m.tag'), side: 'axis', name: tx('vyazma.units.v3m.name'), sub: tx('vyazma.units.v3m.sub'), kind: 'motor', at: [3, 4], hp: 10, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'v11p', tag: tx('vyazma.units.v11p.tag'), side: 'axis', name: tx('vyazma.units.v11p.name'), sub: tx('vyazma.units.v11p.sub'), kind: 'inf', at: [5, 3], hp: 11, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'v106', tag: '106', side: 'axis', name: tx('vyazma.units.v106.name'), sub: tx('vyazma.units.v106.sub'), kind: 'inf', at: [5, 2], hp: 10, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'v246', tag: '246', side: 'axis', name: tx('vyazma.units.v246.name'), sub: tx('vyazma.units.v246.sub'), kind: 'inf', at: [3, 2], hp: 8, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'v23', tag: '23', side: 'axis', name: tx('vyazma.units.v23.name'), sub: tx('vyazma.units.v23.sub'), kind: 'inf', at: [5, 0], hp: 12, atk: 6, def: 3, role: 'field', reach: 9, arrive: 3 },
            { id: 'v20p', tag: tx('vyazma.units.v20p.tag'), side: 'axis', name: tx('vyazma.units.v20p.name'), sub: tx('vyazma.units.v20p.sub'), kind: 'tank', at: [3, 9], hp: 11, atk: 7, def: 3, role: 'push', aim: [5, 9], wake: 2 },
            { id: 'v4pi', tag: tx('vyazma.units.v4pi.tag'), side: 'axis', name: tx('vyazma.units.v4pi.name'), sub: tx('vyazma.units.v4pi.sub'), kind: 'inf', at: [3, 8], hp: 10, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'v12k', tag: tx('vyazma.units.v12k.tag'), side: 'axis', name: tx('vyazma.units.v12k.name'), sub: tx('vyazma.units.v12k.sub'), kind: 'inf', at: [7, 9], hp: 11, atk: 6, def: 3, role: 'push', aim: [6, 9], wake: 2 },
            { id: 'v19p', tag: tx('vyazma.units.v19p.tag'), side: 'axis', name: tx('vyazma.units.v19p.name'), sub: tx('vyazma.units.v19p.sub'), kind: 'tank', at: [8, 7], hp: 9, atk: 6, def: 3, role: 'field', reach: 2 },
        ],
        summary: tx('vyazma.summary'),
        brief: [
            tx('vyazma.brief.0'),
            tx('vyazma.brief.1'),
        ],
        mission: {
            result: [
                [tx('vyazma.mission.result.0.0'), tx('vyazma.mission.result.0.1')],
                [tx('vyazma.mission.result.1.0'), tx('vyazma.mission.result.1.1')],
            ],
            arrive: [
                [tx('vyazma.mission.arrive.0.0'), tx('vyazma.mission.arrive.0.1')],
                [tx('vyazma.mission.arrive.1.0'), tx('vyazma.mission.arrive.1.1')],
            ],
            board: [
                [tx('vyazma.mission.board.0.0'), tx('vyazma.mission.board.0.1')],
                [tx('vyazma.mission.board.1.0'), tx('vyazma.mission.board.1.1')],
            ],
            plan: [
                [tx('vyazma.mission.plan.0.0'), [tx('vyazma.mission.plan.0.1.0'), tx('vyazma.mission.plan.0.1.1')]],
            ],
        },
        history: tx('vyazma.history'),
    };

    // Korsun, 3–17 February 1944: the ring is shut and has two faces. The
    // pocket (Stemmermann) sits about Korsun and is fed by its airfield;
    // Breith's III Panzer Corps comes from the south-west for Hill 239,
    // Vormann's from the south. A board to be held: Hill 239 and
    // Zvenigorodka through seven turns, or sooner by taking Korsun. The
    // thaw turns the fields to mud from turn 2; on turn 6 the pocket
    // breaks for the hill.
    const korsun = {
        id: 'korsun', sides: SIDES, kinds: ARMS, front: 'southwest', final: false, outlast: true, prisoners: true,
        scene: { picture: 'korsun' },
        title: tx('korsun.title'), date: tx('korsun.date'),
        settle: tx('korsun.settle'), board: tx('korsun.board'), enemyName: tx('korsun.enemyName'), weatherCalm: tx('korsun.weatherCalm'),
        weather: [{ from: 2, name: tx('korsun.weather.0.name'), note: tx('korsun.weather.0.note'), tiles: { '.': 'm' } }],
        pushNote: tx('korsun.pushNote'),
        legend: [['snow', tx('korsun.legend.0.1')], ['marsh', tx('korsun.legend.1.1')], ['forest', tx('korsun.legend.2.1')], ['trench', tx('korsun.legend.3.1')], ['heights', tx('korsun.legend.4.1')], ['town', tx('korsun.legend.5.1')]],
        reward: { quick: 5, quickBy: 3, lostBy: -6 },
        supply: { player: [[0, 1], [0, 10], [4, 11], [8, 11]], enemy: [[4, 6], [8, 0], [8, 6], [8, 9]] },
        map: [
            '..f.....f...',
            '.....f......',
            '...f........',
            '......tt....',
            '..f..tKt....',
            '..hS.tt.....',
            '.L...f......',
            '...Z....f...',
            '............',
        ],
        voices: [
            { when: 'feat:both-rings', unit: 'chq', who: [tx('korsun.voices.feat_both-rings.who.0'), 'ivan-konev'], text: tx('korsun.voices.feat_both-rings.text') },
            { when: 'feat:into-the-columns', unit: 'c20t', who: [tx('korsun.voices.feat_into-the-columns.who.0'), 'pavel-rotmistrov'], text: tx('korsun.voices.feat_into-the-columns.text') },
            { when: 'start', unit: ['chq', 'c4g'], who: [tx('korsun.voices.start.who.0'), 'ivan-konev'], text: tx('korsun.voices.start.text') },
            { when: 'start', unit: ['cstm', 'cwik'], by: 'ags', text: tx('korsun.voices.start.text#2') },
            { when: 'turn:2', unit: ['c16p', 'c17p'], by: 'ags', who: [tx('korsun.voices.turn_2.who.0'), 'erich-von-manstein'], text: tx('korsun.voices.turn_2.text') },
            { when: 'weather', unit: ['c5gt', 'c20t', 'chq'], face: 'red-soldier-43', text: tx('korsun.voices.weather.text') },
            { when: 'turn:6', unit: ['cwik', 'c72'], by: 'ags', text: tx('korsun.voices.turn_6.text') },
            { when: 'cut', unit: ['c52', 'c4g', 'c5c', 'c27a'], face: 'red-soldier-43', text: tx('korsun.voices.cut.text') },
            { when: 'surrender', unit: ['c27a', 'c27b', 'c4g', 'c52'], face: 'red-soldier-43', text: tx('korsun.voices.surrender.text') },
            { when: 'goal', unit: ['c52', 'c4g', 'c5c', 'c27a', 'c27b'], face: 'red-soldier-43', text: tx('korsun.voices.goal.text') },
        ],
        goals: [{ at: [4, 6], name: tx('korsun.goals.0.name') }],
        protect: [{ at: [5, 2], name: tx('korsun.protect.0.name') }, { at: [7, 3], name: tx('korsun.protect.1.name') }],
        towns: [[tx('korsun.towns.0.0'), 4, 6], [tx('korsun.towns.1.0'), 5, 3], [tx('korsun.towns.2.0'), 6, 1], [tx('korsun.towns.3.0'), 7, 3]],
        places: [[tx('korsun.places.0.0'), 0, 7], [tx('korsun.places.1.0'), 5, 1.6], [tx('korsun.places.2.0'), 4, 10.9], [tx('korsun.places.3.0'), 8, 0.5], [tx('korsun.places.4.0'), 8, 8]],
        areas: [{ name: tx('korsun.areas.0.name'), tiles: [[3, 5], [3, 6], [3, 7], [4, 4], [4, 5], [4, 6], [4, 7], [5, 4], [5, 5], [5, 6]] }],
        turnLimit: 7,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('korsun.terrain.dot.name'), cost: 1, def: 0, cls: 'snow' },
            m: { name: tx('korsun.terrain.m.name'), cost: 2, def: 0, cls: 'marsh' },
            t: { name: tx('korsun.terrain.t.name'), cost: 2, def: 2, fort: 'pocket', cls: 'trench' },
            f: { name: tx('korsun.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            h: { name: tx('korsun.terrain.h.name'), cost: 2, def: 2, cls: 'heights' },
            K: { name: tx('korsun.terrain.K.name'), cost: 1, def: 1, cls: 'town' },
            S: { name: tx('korsun.terrain.S.name'), cost: 1, def: 1, cls: 'town' },
            L: { name: tx('korsun.terrain.L.name'), cost: 1, def: 1, cls: 'town' },
            Z: { name: tx('korsun.terrain.Z.name'), cost: 1, def: 1, cls: 'town' },
        },
        wings: [
            { id: 'cw5', name: tx('korsun.wings.cw5.name'), sub: tx('korsun.wings.cw5.sub'), kind: 'strike', hp: 3, atk: 4, card: 'airarmy' },
        ],
        units: [
            { id: 'c27a', tag: '337', side: 'red', name: tx('korsun.units.c27a.name'), sub: tx('korsun.units.c27a.sub'), kind: 'inf', at: [2, 4], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'c27b', tag: '180', side: 'red', name: tx('korsun.units.c27b.name'), sub: tx('korsun.units.c27b.sub'), kind: 'inf', at: [4, 3], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'c52', tag: tx('korsun.units.c52.tag'), side: 'red', name: tx('korsun.units.c52.name'), sub: tx('korsun.units.c52.sub'), kind: 'inf', at: [1, 6], hp: 10, atk: 6, def: 3, lead: true, look: 'ushanka' },
            { id: 'c4g', tag: tx('korsun.units.c4g.tag'), side: 'red', name: tx('korsun.units.c4g.name'), sub: tx('korsun.units.c4g.sub'), kind: 'inf', at: [3, 9], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'c4h', tag: tx('korsun.units.c4h.tag'), side: 'red', name: tx('korsun.units.c4h.name'), sub: tx('korsun.units.c4h.sub'), kind: 'inf', at: [5, 8], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'c5c', tag: tx('korsun.units.c5c.tag'), side: 'red', name: tx('korsun.units.c5c.name'), sub: tx('korsun.units.c5c.sub'), kind: 'dragoon', at: [6, 6], hp: 8, atk: 5, def: 2, look: 'ushanka' },
            { id: 'cart', tag: tx('korsun.units.cart.tag'), side: 'red', name: tx('korsun.units.cart.name'), kind: 'heavyart', at: [6, 4], hp: 7, atk: 6, def: 1 },
            { id: 'c5gt', tag: tx('korsun.units.c5gt.tag'), side: 'red', name: tx('korsun.units.c5gt.name'), sub: tx('korsun.units.c5gt.sub'), kind: 'tank', at: [7, 1], hp: 10, atk: 6, def: 3 },
            { id: 'c5m', tag: tx('korsun.units.c5m.tag'), side: 'red', name: tx('korsun.units.c5m.name'), sub: tx('korsun.units.c5m.sub'), kind: 'tank', at: [7, 2], hp: 9, atk: 6, def: 3 },
            { id: 'c20t', tag: tx('korsun.units.c20t.tag'), side: 'red', name: tx('korsun.units.c20t.name'), sub: tx('korsun.units.c20t.sub'), kind: 'tank', at: [7, 3], hp: 10, atk: 6, def: 3, person: [tx('korsun.units.c20t.person.0'), 'pavel-rotmistrov'],
                feat: { id: 'into-the-columns', name: tx('korsun.units.c20t.feat.name'), kind: 'close', plus: 2, text: tx('korsun.units.c20t.feat.text'), history: tx('korsun.units.c20t.feat.history') } },
            { id: 'c29t', tag: tx('korsun.units.c29t.tag'), side: 'red', name: tx('korsun.units.c29t.name'), sub: tx('korsun.units.c29t.sub'), kind: 'tank', at: [7, 5], hp: 10, atk: 6, def: 3 },
            { id: 'c53', tag: tx('korsun.units.c53.tag'), side: 'red', name: tx('korsun.units.c53.name'), sub: tx('korsun.units.c53.sub'), kind: 'inf', at: [7, 7], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'c18t', tag: tx('korsun.units.c18t.tag'), side: 'red', name: tx('korsun.units.c18t.name'), sub: tx('korsun.units.c18t.sub'), kind: 'tank', at: [6, 8], hp: 9, atk: 6, def: 3 },
            { id: 'c2ta', tag: tx('korsun.units.c2ta.tag'), side: 'red', name: tx('korsun.units.c2ta.name'), sub: tx('korsun.units.c2ta.sub'), kind: 'tank', at: [3, 0], hp: 10, atk: 6, def: 3, arrive: 3, card: 'tankarmy' },
            { id: 'cres', tag: tx('korsun.units.cres.tag'), side: 'red', name: tx('korsun.units.cres.name'), sub: tx('korsun.units.cres.sub'), kind: 'inf', at: [6, 2], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'chq', tag: tx('korsun.units.chq.tag'), pic: 'hq', side: 'red', name: tx('korsun.units.chq.name'), sub: tx('korsun.units.chq.sub'), kind: 'hq', at: [6, 9], hp: 6, atk: 3, def: 3, person: [tx('korsun.units.chq.person.0'), 'ivan-konev'],
                feat: { id: 'both-rings', name: tx('korsun.units.chq.feat.name'), kind: 'order', plus: 2, text: tx('korsun.units.chq.feat.text'), history: tx('korsun.units.chq.feat.history') } },
            { id: 'cstm', tag: tx('korsun.units.cstm.tag'), side: 'axis', name: tx('korsun.units.cstm.name'), sub: tx('korsun.units.cstm.sub'), kind: 'hq', at: [4, 6], hp: 11, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'c88', tag: '88', side: 'axis', name: tx('korsun.units.c88.name'), sub: tx('korsun.units.c88.sub'), kind: 'inf', at: [3, 6], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'ckab', tag: tx('korsun.units.ckab.tag'), side: 'axis', name: tx('korsun.units.ckab.name'), sub: tx('korsun.units.ckab.sub'), kind: 'inf', at: [4, 5], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'c57', tag: '57', side: 'axis', name: tx('korsun.units.c57.name'), sub: tx('korsun.units.c57.sub'), kind: 'inf', at: [4, 7], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'c389', tag: '389', side: 'axis', name: tx('korsun.units.c389.name'), sub: tx('korsun.units.c389.sub'), kind: 'inf', at: [3, 7], hp: 8, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'c72', tag: '72', side: 'axis', name: tx('korsun.units.c72.name'), sub: tx('korsun.units.c72.sub'), kind: 'inf', at: [5, 6], hp: 10, atk: 6, def: 3, role: 'push', aim: [5, 2], wake: 6 },
            { id: 'cwik', tag: tx('korsun.units.cwik.tag'), side: 'axis', name: tx('korsun.units.cwik.name'), sub: tx('korsun.units.cwik.sub'), kind: 'tank', at: [5, 5], hp: 11, atk: 7, def: 3, role: 'push', aim: [5, 2], wake: 6 },
            { id: 'c11p', tag: tx('korsun.units.c11p.tag'), side: 'axis', name: tx('korsun.units.c11p.name'), sub: tx('korsun.units.c11p.sub'), kind: 'tank', at: [8, 6], hp: 8, atk: 6, def: 3, role: 'field', reach: 2 },
            { id: 'c13p', tag: tx('korsun.units.c13p.tag'), side: 'axis', name: tx('korsun.units.c13p.name'), sub: tx('korsun.units.c13p.sub'), kind: 'tank', at: [8, 8], hp: 8, atk: 6, def: 3, role: 'field', reach: 2 },
            { id: 'c16p', tag: tx('korsun.units.c16p.tag'), side: 'axis', name: tx('korsun.units.c16p.name'), sub: tx('korsun.units.c16p.sub'), kind: 'tank', at: [8, 1], hp: 11, atk: 7, def: 3, role: 'push', aim: [5, 2], arrive: 2 },
            { id: 'c17p', tag: tx('korsun.units.c17p.tag'), side: 'axis', name: tx('korsun.units.c17p.name'), sub: tx('korsun.units.c17p.sub'), kind: 'tank', at: [8, 2], hp: 11, atk: 7, def: 3, role: 'push', aim: [7, 3], arrive: 2 },
            { id: 'cbak', tag: tx('korsun.units.cbak.tag'), side: 'axis', name: tx('korsun.units.cbak.name'), sub: tx('korsun.units.cbak.sub'), kind: 'heavy', at: [8, 0], hp: 8, atk: 8, def: 3, role: 'push', aim: [5, 2], arrive: 2 },
            { id: 'c1p', tag: tx('korsun.units.c1p.tag'), side: 'axis', name: tx('korsun.units.c1p.name'), sub: tx('korsun.units.c1p.sub'), kind: 'tank', at: [7, 0], hp: 10, atk: 7, def: 3, role: 'push', aim: [5, 2], arrive: 4 },
            { id: 'clah', tag: 'LSSAH', side: 'axis', name: tx('korsun.units.clah.name'), sub: tx('korsun.units.clah.sub'), kind: 'tank', at: [8, 1], hp: 10, atk: 7, def: 3, role: 'push', aim: [5, 2], arrive: 4 },
        ],
        summary: tx('korsun.summary'),
        brief: [
            tx('korsun.brief.0'),
            tx('korsun.brief.1'),
        ],
        mission: {
            result: [
                [tx('korsun.mission.result.0.0'), tx('korsun.mission.result.0.1')],
                [tx('korsun.mission.result.1.0'), tx('korsun.mission.result.1.1')],
            ],
            arrive: [
                [tx('korsun.mission.arrive.0.0'), tx('korsun.mission.arrive.0.1')],
            ],
            board: [
                [tx('korsun.mission.board.0.0'), tx('korsun.mission.board.0.1')],
                [tx('korsun.mission.board.1.0'), tx('korsun.mission.board.1.1')],
                [tx('korsun.mission.board.2.0'), tx('korsun.mission.board.2.1')],
                [tx('korsun.mission.board.3.0'), tx('korsun.mission.board.3.1')],
            ],
        },
        history: tx('korsun.history'),
    };

    // Budapest, 26 December 1944–13 February 1945: the ring is shut. The
    // Danube runs down column 5: Pest (flat, east) and Buda (hills, west)
    // are joined by two bridges, blown on turn 5 when Pest falls back. The
    // garrison is fed by the glider strip on the Vérmező below Castle
    // Hill. Gille's IV SS Panzer Corps comes from the west edge on turn 2
    // (Konrad I), Breith's armour on turn 4 (Konrad III), at the back of
    // the corps that storm Buda.
    const budapest = {
        id: 'budapest', sides: SIDES, kinds: ARMS, front: 'south', final: false, prisoners: true,
        scene: { picture: 'budapest' },
        title: tx('budapest.title'), date: tx('budapest.date'),
        settle: tx('budapest.settle'), board: tx('budapest.board'), enemyName: tx('budapest.enemyName'), weatherCalm: tx('budapest.weatherCalm'),
        weather: [{ from: 5, name: tx('budapest.weather.0.name'), note: tx('budapest.weather.0.note'), tiles: { '=': 'x' } }],
        pushNote: tx('budapest.pushNote'),
        legend: [['steppe', tx('budapest.legend.0.1')], ['forest', tx('budapest.legend.1.1')], ['heights', tx('budapest.legend.2.1')], ['town', tx('budapest.legend.3.1')], ['city', tx('budapest.legend.4.1')], ['kremlin', tx('budapest.legend.5.1')], ['river', tx('budapest.legend.6.1')], ['bridge', tx('budapest.legend.7.1')]],
        reward: { quick: 6, quickBy: 3, lostBy: -6 },
        supply: { player: [[0, 11], [4, 11], [8, 11], [8, 3]], enemy: [[3, 3], [0, 0], [4, 0], [8, 0]] },
        map: [
            '..f..~......',
            '.f.h.~.PP...',
            '..hBB~PPP...',
            '.hhVB=PPP...',
            '..hhC=PPP...',
            '..hGB~PP....',
            '...h.~......',
            '.f...~......',
            '.....~......',
        ],
        voices: [
            { when: 'start', unit: ['d18g', 'dhq'], who: [tx('budapest.voices.start.who.0'), 'malinovsky'], text: tx('budapest.voices.start.text') },
            { when: 'start', unit: ['dcas', 'd8ss'], by: 'hungary', text: tx('budapest.voices.start.text#2') },
            { when: 'turn:2', unit: ['dtot', 'dwik'], by: 'hungary', text: tx('budapest.voices.turn_2.text') },
            { when: 'weather', unit: ['d18g', 'd30', 'dhq'], face: 'red-soldier-45', text: tx('budapest.voices.weather.text') },
            { when: 'turn:4', unit: ['d1p', 'd3p'], by: 'hungary', text: tx('budapest.voices.turn_4.text') },
            { when: 'cut', unit: ['d75', 'd37', 'd83', 'd2gm'], face: 'red-soldier-45', text: tx('budapest.voices.cut.text') },
            { when: 'surrender', unit: ['d75', 'd37', 'd83', 'd18g'], face: 'red-soldier-45', text: tx('budapest.voices.surrender.text') },
            { when: 'goal', unit: ['d83', 'd75', 'd37', 'dbuda', 'd2gm'], face: 'red-soldier-45', text: tx('budapest.voices.goal.text') },
        ],
        goals: [{ at: [4, 4], name: tx('budapest.goals.0.name') }],
        towns: [[tx('budapest.towns.0.0'), 3, 7], [tx('budapest.towns.1.0'), 3, 4]],
        places: [[tx('budapest.places.0.0'), 7, 5.4], [tx('budapest.places.1.0'), 3, 2.6], [tx('budapest.places.2.0'), 5, 2.6], [tx('budapest.places.3.0'), 2, 0.5], [tx('budapest.places.4.0'), 7, 0.9], [tx('budapest.places.5.0'), 8, 3.4]],
        areas: [{ name: tx('budapest.areas.0.name'), tiles: [[2, 3], [2, 4], [3, 2], [3, 3], [3, 4], [4, 3], [4, 4], [5, 3], [5, 4], [1, 7], [2, 6], [2, 7], [3, 6], [3, 7], [3, 8], [4, 6], [4, 7], [5, 6]] }],
        turnLimit: 8,
        lines: {}, sectors: {},
        terrain: {
            '.': { name: tx('budapest.terrain.dot.name'), cost: 1, def: 0, cls: 'steppe' },
            f: { name: tx('budapest.terrain.f.name'), cost: 2, def: 1, cls: 'forest' },
            h: { name: tx('budapest.terrain.h.name'), cost: 2, def: 2, cls: 'heights' },
            G: { name: tx('budapest.terrain.G.name'), cost: 2, def: 2, cls: 'heights' },
            B: { name: tx('budapest.terrain.B.name'), cost: 1, def: 1, cls: 'town' },
            V: { name: tx('budapest.terrain.V.name'), cost: 1, def: 1, cls: 'town' },
            P: { name: tx('budapest.terrain.P.name'), cost: 1, def: 2, cls: 'city' },
            C: { name: tx('budapest.terrain.C.name'), cost: 2, def: 3, fort: 'castle', cls: 'kremlin' },
            '~': { name: tx('budapest.terrain.wave.name'), cost: 99, def: 0, water: true, cls: 'river' },
            '=': { name: tx('budapest.terrain.bar.name'), cost: 1, def: 0, span: true, cls: 'bridge' },
            x: { name: tx('budapest.terrain.x.name'), cost: 99, def: 0, water: true, cls: 'blown' },
        },
        wings: [
            { id: 'dw17', name: tx('budapest.wings.dw17.name'), sub: tx('budapest.wings.dw17.sub'), kind: 'strike', hp: 3, atk: 4, card: 'airarmy' },
        ],
        units: [
            { id: 'd18g', tag: tx('budapest.units.d18g.tag'), side: 'red', name: tx('budapest.units.d18g.name'), sub: tx('budapest.units.d18g.sub'), kind: 'inf', at: [2, 9], hp: 10, atk: 6, def: 3, lead: true, look: 'ushanka' },
            { id: 'd30', tag: tx('budapest.units.d30.tag'), side: 'red', name: tx('budapest.units.d30.name'), sub: tx('budapest.units.d30.sub'), kind: 'inf', at: [4, 9], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'dro7', tag: tx('budapest.units.dro7.tag'), side: 'red', name: tx('budapest.units.dro7.name'), sub: tx('budapest.units.dro7.sub'), kind: 'inf', at: [3, 9], hp: 8, atk: 5, def: 3, look: 'helmet' },
            { id: 'dart', tag: tx('budapest.units.dart.tag'), side: 'red', name: tx('budapest.units.dart.name'), sub: tx('budapest.units.dart.sub'), kind: 'heavyart', at: [3, 10], hp: 7, atk: 6, def: 1,
                feat: { id: 'point-blank', name: tx('budapest.units.dart.feat.name'), kind: 'direct', plus: 3, text: tx('budapest.units.dart.feat.text'), history: tx('budapest.units.dart.feat.history') } },
            { id: 'dhq', tag: tx('budapest.units.dhq.tag'), pic: 'hq', side: 'red', name: tx('budapest.units.dhq.name'), sub: tx('budapest.units.dhq.sub'), kind: 'hq', at: [4, 10], hp: 6, atk: 3, def: 3,
                feat: { id: 'summons', name: tx('budapest.units.dhq.feat.name'), kind: 'parley', ring: 2, text: tx('budapest.units.dhq.feat.text'), history: tx('budapest.units.dhq.feat.history') } },
            { id: 'd75', tag: tx('budapest.units.d75.tag'), side: 'red', name: tx('budapest.units.d75.name'), sub: tx('budapest.units.d75.sub'), kind: 'inf', at: [0, 3], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'd37', tag: tx('budapest.units.d37.tag'), side: 'red', name: tx('budapest.units.d37.name'), sub: tx('budapest.units.d37.sub'), kind: 'inf', at: [7, 3], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'd83', tag: tx('budapest.units.d83.tag'), side: 'red', name: tx('budapest.units.d83.name'), sub: tx('budapest.units.d83.sub'), kind: 'inf', at: [7, 4], hp: 8, atk: 6, def: 3, look: 'sailor' },
            { id: 'd2gm', tag: tx('budapest.units.d2gm.tag'), side: 'red', name: tx('budapest.units.d2gm.name'), sub: tx('budapest.units.d2gm.sub'), kind: 'tank', at: [4, 1], hp: 9, atk: 6, def: 3 },
            { id: 'd4ga', tag: tx('budapest.units.d4ga.tag'), side: 'red', name: tx('budapest.units.d4ga.name'), sub: tx('budapest.units.d4ga.sub'), kind: 'inf', at: [2, 1], hp: 10, atk: 6, def: 3, look: 'ushanka' },
            { id: 'd18t', tag: tx('budapest.units.d18t.tag'), side: 'red', name: tx('budapest.units.d18t.name'), sub: tx('budapest.units.d18t.sub'), kind: 'tank', at: [6, 1], hp: 9, atk: 6, def: 3 },
            { id: 'd5c', tag: tx('budapest.units.d5c.tag'), side: 'red', name: tx('budapest.units.d5c.name'), sub: tx('budapest.units.d5c.sub'), kind: 'dragoon', at: [8, 2], hp: 8, atk: 5, def: 2, need: 1 },
            // 「닷새를 기다려 힘을 모은다」 (this season's answer): the
            // corps Malinovsky asked the five days for (Malinovsky–Zakharov 1965, Shtemenko).
            { id: 'd4gm', tag: tx('budapest.units.d4gm.tag'), side: 'red', name: tx('budapest.units.d4gm.name'), sub: tx('budapest.units.d4gm.sub'), kind: 'tank', at: [5, 9], hp: 10, atk: 6, def: 3, arrive: 2, flag: 'choice:five' },
            { id: 'dres', tag: tx('budapest.units.dres.tag'), side: 'red', name: tx('budapest.units.dres.name'), sub: tx('budapest.units.dres.sub'), kind: 'tank', at: [8, 4], hp: 10, atk: 6, def: 3, arrive: 5, card: 'tankarmy' },
            { id: 'dbuda', tag: tx('budapest.units.dbuda.tag'), side: 'red', name: tx('budapest.units.dbuda.name'), sub: tx('budapest.units.dbuda.sub'), kind: 'inf', at: [6, 4], hp: 5, atk: 5, def: 2, arrive: 5, look: 'helmet' },
            { id: 'dcas', tag: tx('budapest.units.dcas.tag'), side: 'axis', name: tx('budapest.units.dcas.name'), sub: tx('budapest.units.dcas.sub'), kind: 'hq', at: [4, 4], hp: 10, atk: 5, def: 3, role: 'field', reach: 0, person: [tx('budapest.units.dcas.person.0'), 'karl-pfeffer-wildenbruch'],
                gift: { id: 'last-house', name: tx('budapest.units.dcas.gift.name'), kind: 'airlift', at: [3, 3], heal: 1, who: [tx('budapest.units.dcas.gift.who.0'), 'karl-pfeffer-wildenbruch'],
                    text: tx('budapest.units.dcas.gift.text'),
                    history: tx('budapest.units.dcas.gift.history') } },
            { id: 'd8ss', tag: tx('budapest.units.d8ss.tag'), side: 'axis', name: tx('budapest.units.d8ss.name'), sub: tx('budapest.units.d8ss.sub'), kind: 'inf', at: [4, 3], hp: 11, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'dh1', tag: tx('budapest.units.dh1.tag'), side: 'axis', name: tx('budapest.units.dh1.name'), sub: tx('budapest.units.dh1.sub'), kind: 'inf', at: [3, 2], hp: 8, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'dver', tag: tx('budapest.units.dver.tag'), side: 'axis', name: tx('budapest.units.dver.name'), sub: tx('budapest.units.dver.sub'), kind: 'garrison', at: [3, 3], hp: 8, atk: 5, def: 3, role: 'field', reach: 0 },
            { id: 'dgel', tag: tx('budapest.units.dgel.tag'), side: 'axis', name: tx('budapest.units.dgel.name'), sub: tx('budapest.units.dgel.sub'), kind: 'garrison', at: [5, 3], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'd271', tag: '271', side: 'axis', name: tx('budapest.units.d271.name'), sub: tx('budapest.units.d271.sub'), kind: 'inf', at: [3, 4], hp: 9, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'dbil', tag: tx('budapest.units.dbil.tag'), side: 'axis', name: tx('budapest.units.dbil.name'), sub: tx('budapest.units.dbil.sub'), kind: 'inf', at: [5, 4], hp: 8, atk: 6, def: 3, role: 'field', reach: 1 },
            { id: 'd13p', tag: tx('budapest.units.d13p.tag'), side: 'axis', name: tx('budapest.units.d13p.name'), sub: tx('budapest.units.d13p.sub'), kind: 'tank', at: [3, 6], hp: 10, atk: 7, def: 3, role: 'push', aim: [3, 4], wake: 4 },
            { id: 'dfhh', tag: 'FHH', side: 'axis', name: tx('budapest.units.dfhh.name'), sub: tx('budapest.units.dfhh.sub'), kind: 'inf', at: [2, 7], hp: 10, atk: 6, def: 3, role: 'push', aim: [3, 4], wake: 4 },
            { id: 'dh10', tag: tx('budapest.units.dh10.tag'), side: 'axis', name: tx('budapest.units.dh10.name'), sub: tx('budapest.units.dh10.sub'), kind: 'inf', at: [3, 8], hp: 8, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'dh12', tag: tx('budapest.units.dh12.tag'), side: 'axis', name: tx('budapest.units.dh12.name'), sub: tx('budapest.units.dh12.sub'), kind: 'inf', at: [1, 7], hp: 8, atk: 5, def: 3, role: 'field', reach: 1 },
            { id: 'd22ss', tag: tx('budapest.units.d22ss.tag'), side: 'axis', name: tx('budapest.units.d22ss.name'), sub: tx('budapest.units.d22ss.sub'), kind: 'inf', at: [4, 6], hp: 10, atk: 6, def: 3, role: 'push', aim: [4, 4], wake: 4 },
            { id: 'dtot', tag: tx('budapest.units.dtot.tag'), side: 'axis', name: tx('budapest.units.dtot.name'), sub: tx('budapest.units.dtot.sub'), kind: 'tank', at: [1, 0], hp: 11, atk: 7, def: 3, role: 'push', aim: [3, 3], arrive: 2 },
            { id: 'dwik', tag: tx('budapest.units.dwik.tag'), side: 'axis', name: tx('budapest.units.dwik.name'), sub: tx('budapest.units.dwik.sub'), kind: 'tank', at: [3, 0], hp: 11, atk: 7, def: 3, role: 'push', aim: [3, 3], arrive: 2 },
            { id: 'd1p', tag: tx('budapest.units.d1p.tag'), side: 'axis', name: tx('budapest.units.d1p.name'), sub: tx('budapest.units.d1p.sub'), kind: 'tank', at: [7, 0], hp: 11, atk: 7, def: 3, role: 'push', aim: [3, 3], arrive: 4 },
            { id: 'd3p', tag: tx('budapest.units.d3p.tag'), side: 'axis', name: tx('budapest.units.d3p.name'), sub: tx('budapest.units.d3p.sub'), kind: 'tank', at: [8, 0], hp: 11, atk: 7, def: 3, role: 'push', aim: [3, 3], arrive: 4 },
        ],
        summary: tx('budapest.summary'),
        brief: [
            tx('budapest.brief.0'),
            tx('budapest.brief.1'),
        ],
        mission: {
            result: [
                [tx('budapest.mission.result.0.0'), tx('budapest.mission.result.0.1')],
                [tx('budapest.mission.result.1.0'), tx('budapest.mission.result.1.1')],
            ],
            arrive: [
                [tx('budapest.mission.arrive.0.0'), tx('budapest.mission.arrive.0.1')],
                [tx('budapest.mission.arrive.1.0'), tx('budapest.mission.arrive.1.1')],
            ],
            board: [
                [tx('budapest.mission.board.0.0'), tx('budapest.mission.board.0.1')],
                [tx('budapest.mission.board.1.0'), tx('budapest.mission.board.1.1')],
                [tx('budapest.mission.board.2.0'), tx('budapest.mission.board.2.1')],
            ],
        },
        history: tx('budapest.history'),
    };

    // The enemy's commanders: on a front a threat names as his
    // (`lead`), his rule stands in for his army group's trait. Each works
    // another way (engine.js leadOf): none is 「~이 없으면 적의 힘 +2」.
    const commanders = {
        guderian: { who: [tx('commanders.guderian.who.0'), 'heinz-guderian'], faction: 'agc', trait: { name: tx('commanders.guderian.trait.name'), motion: 'charge', kind: 'wedge', by: 2,
            rule: tx('commanders.guderian.trait.rule'),
            text: tx('commanders.guderian.trait.text') } },
        leeb: { who: [tx('commanders.leeb.who.0'), 'wilhelm-ritter-von-leeb'], faction: 'agn', trait: { name: tx('commanders.leeb.trait.name'), motion: 'march', kind: 'siege', food: -2,
            rule: tx('commanders.leeb.trait.rule'),
            text: tx('commanders.leeb.trait.text') } },
        model: { who: [tx('commanders.model.who.0'), 'walter-model'], faction: 'agc', trait: { name: tx('commanders.model.trait.name'), motion: 'march', kind: 'stubborn',
            rule: tx('commanders.model.trait.rule'),
            text: tx('commanders.model.trait.text') } },
        paulus: { who: [tx('commanders.paulus.who.0'), 'friedrich-paulus'], faction: 'ags', trait: { name: tx('commanders.paulus.trait.name'), motion: 'march', kind: 'pocket', by: 3,
            rule: tx('commanders.paulus.trait.rule'),
            text: tx('commanders.paulus.trait.text') } },
        manstein: { who: [tx('commanders.manstein.who.0'), 'erich-von-manstein'], faction: 'ags', trait: { name: tx('commanders.manstein.trait.name'), motion: 'charge', kind: 'riposte', by: 3,
            rule: tx('commanders.manstein.trait.rule'),
            text: tx('commanders.manstein.trait.text') } },
        hoth: { who: [tx('commanders.hoth.who.0'), 'hermann-hoth'], faction: 'ags', trait: { name: tx('commanders.hoth.trait.name'), motion: 'charge', kind: 'shift', by: 3, fronts: ['south', 'southwest'],
            rule: tx('commanders.hoth.trait.rule'),
            text: tx('commanders.hoth.trait.text') } },
        antonescu: { who: [tx('commanders.antonescu.who.0'), 'ion-antonescu'], faction: 'romania', trait: { name: tx('commanders.antonescu.trait.name'), motion: 'march', kind: 'brittle', by: 2,
            rule: tx('commanders.antonescu.trait.rule'),
            text: tx('commanders.antonescu.trait.text') } },
        heinrici: { who: [tx('commanders.heinrici.who.0'), 'gotthard-heinrici'], faction: 'agc', trait: { name: tx('commanders.heinrici.trait.name'), motion: 'march', kind: 'hollow',
            rule: tx('commanders.heinrici.trait.rule'),
            text: tx('commanders.heinrici.trait.text') } },
        rundstedt: { who: [tx('commanders.rundstedt.who.0'), 'gerd-von-rundstedt'], faction: 'ags', trait: { name: tx('commanders.rundstedt.trait.name'), motion: 'charge', kind: 'encircle', by: 1,
            rule: tx('commanders.rundstedt.trait.rule'),
            text: tx('commanders.rundstedt.trait.text') } },
        kleist: { who: [tx('commanders.kleist.who.0'), 'ewald-von-kleist'], faction: 'aga', trait: { name: tx('commanders.kleist.trait.name'), motion: 'march', kind: 'drain', stat: 'industry', by: -5,
            rule: tx('commanders.kleist.trait.rule'),
            text: tx('commanders.kleist.trait.text') } },
        friessner: { who: [tx('commanders.friessner.who.0'), 'johannes-friessner'], faction: 'hungary', trait: { name: tx('commanders.friessner.trait.name'), motion: 'charge', kind: 'parry', when: { not: { card: 'tankarmy' } },
            rule: tx('commanders.friessner.trait.rule'),
            text: tx('commanders.friessner.trait.text') } },
        wohler: { who: [tx('commanders.wohler.who.0'), 'otto-wohler'], faction: 'hungary', trait: { name: tx('commanders.wohler.trait.name'), motion: 'charge', kind: 'divert', by: 2, from: 'west',
            rule: tx('commanders.wohler.trait.rule'),
            text: tx('commanders.wohler.trait.text') } },
        kuchler: { who: [tx('commanders.kuchler.who.0'), 'georg-von-kuchler'], faction: 'agn', trait: { name: tx('commanders.kuchler.trait.name'), motion: 'march', kind: 'elastic',
            rule: tx('commanders.kuchler.trait.rule'),
            text: tx('commanders.kuchler.trait.text') } },
        bock: { who: [tx('commanders.bock.who.0'), 'fedor-von-bock'], faction: 'ags', trait: { name: tx('commanders.bock.trait.name'), motion: 'charge', kind: 'rout', extra: 1, when: { alloc: ['<', 2] },
            rule: tx('commanders.bock.trait.rule'),
            text: tx('commanders.bock.trait.text') } },
        hollidt: { who: [tx('commanders.hollidt.who.0'), 'karl-adolf-hollidt'], faction: 'ags', trait: { name: tx('commanders.hollidt.trait.name'), motion: 'march', kind: 'weary', by: 2, over: 3,
            rule: tx('commanders.hollidt.trait.rule'),
            text: tx('commanders.hollidt.trait.text') } },
        kluge: { who: [tx('commanders.kluge.who.0'), 'gunther-von-kluge'], faction: 'agc', trait: { name: tx('commanders.kluge.trait.name'), motion: 'march', kind: 'scorch', food: -1,
            rule: tx('commanders.kluge.trait.rule'),
            text: tx('commanders.kluge.trait.text') } },
        schorner: { who: [tx('commanders.schorner.who.0'), 'ferdinand-schorner'], trait: { name: tx('commanders.schorner.trait.name'), motion: 'march', kind: 'reel',
            rule: tx('commanders.schorner.trait.rule'),
            text: tx('commanders.schorner.trait.text') } },
        harpe: { who: [tx('commanders.harpe.who.0'), 'josef-harpe'], trait: { name: tx('commanders.harpe.trait.name'), motion: 'march', kind: 'snowball', up: 2, down: 3,
            rule: tx('commanders.harpe.trait.rule'),
            text: tx('commanders.harpe.trait.text') } },
        rendulic: { who: [tx('commanders.rendulic.who.0'), 'lothar-rendulic'], faction: 'agn', trait: { name: tx('commanders.rendulic.trait.name'), motion: 'march', when: { card: 'airarmy' }, by: -2,
            rule: tx('commanders.rendulic.trait.rule'),
            text: tx('commanders.rendulic.trait.text') } },
    };
    const leads = {
        barbarossa: { north: 'leeb', west: 'guderian', southwest: 'rundstedt' }, typhoon: { west: 'guderian', north: 'leeb', south: 'rundstedt' }, general: { west: 'model', north: { lead: 'kuchler', pressure: 4 }, southwest: 'bock' },
        blau: { southwest: 'hoth', south: 'paulus', caucasus: 'manstein' }, stalingrad: { south: 'paulus', west: 'model', caucasus: 'kleist' },
        // (With the army groups' old traits gone the rehearsal plan mustered
        // these battles' fronts with more, or less, to spare than the boards
        // were measured for; the pressure puts the margin back.)
        uranus: { south: { lead: 'paulus', pressure: 7 }, southwest: 'manstein', caucasus: 'kleist' },
        kursk: { southwest: { lead: 'hoth', pressure: 9 }, west: 'model', south: 'hollidt' }, dnieper: { southwest: 'manstein', west: 'kluge', south: 'hollidt' },
        korsun: { southwest: 'manstein', caucasus: 'kleist', north: 'kuchler', south: 'schorner' }, bagration: { west: { lead: 'model', pressure: 9 }, south: 'antonescu', southwest: 'harpe' },
        // Heinrici's emptied trench takes half of what the cards bring to the
        // last offensive: his front's pressure is that much less (11 → 8),
        // so the season still goes as history did under the rehearsal plan.
        vistula: { south: 'friessner', west: 'harpe', north: 'schorner' },
        berlin: { west: { lead: 'heinrici', pressure: 8 }, south: 'wohler', north: 'rendulic' },
    };

    const battles = { yelnya, moscow: moscowBattle, stalingrad: stalingradBattle, uranus: uranusBattle, kursk: kurskBattle, bagration: bagrationBattle, kiev: kievBattle, berlin: berlinBattle, kuban, kharkov, vyazma, korsun, budapest };
    const data = {
        id: 'great-patriotic-war', title: tx('data.title'), saveVersion: 1, edition: 20, factions, troops, fronts, frontOrder, startLines, cards, turns, battles, epilogue,
        map, ui, portraits, pictures, pictureDir: '/images/great-patriotic-war/', roles, glossary,
        commanders, leads, texts, economy, command, leaders, quality, mobilize, unrest, outcome, spoils, frontMoves, verdict, modifiers, extraThreats, scoring, rehearsal, promo,
    };
    if (typeof module === 'object' && module.exports) module.exports = data;
    else (root.WarScenarios = root.WarScenarios || {})[data.id] = data;
})(typeof window !== 'undefined' ? window : globalThis);
