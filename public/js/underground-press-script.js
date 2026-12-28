// 「지하 인쇄소」의 밤과 글: 등장인물, 대사, 밤마다 거리를 지나는 것들.
// 엔진(underground-press-engine.js)은 nights와 대사의 줄 수만 읽는다.
(function (root) {
    'use strict';
    // 바쿠의 지하 인쇄소 「니나」(1901~1905). 집과 기계, 규율은 레오니트 크라신의 회고(『지하의 볼셰비키』)와
    // 인쇄공 바노 스투루아의 회고를 따른다: 타타르 구역의 집, 벽장 밑 굴, 옆집 마구간 한가운데의 기계 방,
    // 지하로 내려앉는 콘크리트 굴 문, 아우크스부르크 공장의 속도 인쇄기, 굴 문을 감춘 뒤에만 여는 대문.
    // 밤 사이 장면에는 이 인쇄소에 손을 댄 널리 알려진 사람들이 나온다: 레닌의 1901년 편지(빈–타브리즈–바쿠 길, 지형),
    // 크룹스카야의 장부(바쿠 조직의 암호명 「말들」), 고리키의 돈줄, 코미사르젭스카야의 1903년 바쿠 공연
    // (헌병대장 집, 쉰 루블짜리 표, 「인쇄 잉크 냄새」), 1904년 12월 총파업의 자파리제.
    // 게임이 보탠 것: 순사의 순찰과 수색(이 집은 끝내 들키지 않았다), 밤마다의 몫, 북풍과 유정 화재의 규칙,
    // 등유통, 파업 전단을 이 인쇄소가 세 말로 찍었다는 것.
    const cast = {
        krasin: { name: '레오니트 크라신', role: '「니키티치」 · 발전소 건설 기사' },
        lenin: { name: '블라디미르 레닌', role: '『이스크라』 편집부' },
        krupskaya: { name: '나데즈다 크룹스카야', role: '『이스크라』 편집부 서기' },
        gorky: { name: '막심 고리키', role: '작가' },
        komissarzhevskaya: { name: '베라 코미사르젭스카야', role: '배우' },
        dzhaparidze: { name: '프로코피 자파리제', role: '「알료샤」 · 파업 위원회' },
        semyon: { name: '트리폰 예누키제', role: '「세묜」 · 인쇄소 책임자' },
        avel: { name: '아벨 예누키제', role: '인쇄공들의 조장' },
        sturua: { name: '바노 스투루아', role: '인쇄공' },
        cabman: { name: '마부', role: '세묜의 친구 · 마구간 주인' },
        police: { name: '순사', role: '구역 순찰' },
    };
    // place: 그 말이 어디서 언제 나온 것인가(장면 위에 한 줄로 뜬다). 다음 줄은 앞 줄의 것을 잇는다.
    const line = (who, text, place) => (place ? { who, text, place } : { who, text });
    const scenes = {
        intro: [
            line('lenin', '『이스크라』를 바쿠로 보냅니다. 거기에 인쇄할 사람이 있습니까? 있다면 인쇄판을 뜰 틀을 보낼 테니 거기서 찍으세요.', '1901년 6월 · 뮌헨에서 바쿠로 온 편지'),
            line('krupskaya', '바쿠 동지들은 우리 장부에 「말들」이라는 암호명으로 적혀 있어요.', '『이스크라』 편집부의 주소록'),
            line('krasin', '인쇄판 틀은 책 표지 속에 숨겨 왔습니다. 호랑이와 뱀 그림책이었지요. 세관은 눈치채지 못했습니다.', '바쿠 세관'),
            line('krasin', '나는 낮에는 발전소를 짓고 밤에는 이 인쇄소를 돌봅니다. 벽장 밑 굴을 지나면 옆집 마구간 속에 숨긴 방이 나옵니다.', '1903년 가을 · 바쿠 타타르 구역'),
            line('krasin', '그 방에 독일제 인쇄기가 있습니다. 오늘 밤에는 당 중앙위원회의 선언을 찍습니다.'),
            line('semyon', '규칙은 하나입니다. 굴 문을 닫기 전에는 대문을 열지 않습니다. 찍은 것은 마부가 등유통에 숨겨 싣고 갑니다.'),
        ],
        night2: [
            line('gorky', '나도 인쇄소에 돈을 보탰습니다. 부자 친구들도 끌어들였지요.', '인쇄소의 돈줄'),
            line('komissarzhevskaya', '바쿠 헌병대장이 제 팬이었어요. 그 사람 집에서 부자들에게 비싼 표를 팔고 공연했지요.', '1903년 · 바쿠 순회공연'),
            line('krasin', '공연이 끝나자 지폐로 엮은 꽃다발이 올라왔습니다. 나는 냄새를 맡고 말했지요. 「인쇄 잉크 냄새가 나네요.」'),
            line('krasin', '그 돈으로 이 인쇄기를 샀습니다. 오늘은 당 강령을 찍습니다.', '1904년 겨울 · 바쿠'),
            line('semyon', '유정에 불이 나면 순사들이 예민해집니다. 불이 타는 동안은 의심이 두 배로 빨리 오릅니다.'),
        ],
        night3: [
            line('krasin', '나는 말라리아에 걸려 바쿠를 떠납니다. 인쇄소는 세묜이 맡습니다.', '1904년 · 바쿠를 떠나며'),
            line('dzhaparidze', '오늘 아침 유전 노동자들이 일손을 놓았습니다. 총파업입니다.', '1904년 12월 13일 · 총파업'),
            line('dzhaparidze', '전단 「모든 노동자에게」를 찍어 주세요. 유전에서는 러시아인, 아르메니아인, 타타르인이 함께 일합니다. 세 말로 찍어야 합니다.'),
            line('semyon', '판은 기계를 멈추고 굴 문을 연 채로 바꿉니다. 세 말을 고루 채우세요.'),
        ],
        outro: [
            line('dzhaparidze', '파업이 이겼습니다. 하루 아홉 시간 노동을 계약서로 받아 냈습니다.', '1904년 12월 30일'),
            line('semyon', '이 인쇄소는 끝까지 들키지 않았습니다.', '1905년 · 바쿠'),
            line('krasin', '혁명이 일어나자 인쇄소는 지하에서 나왔습니다. 그 인쇄기는 페테르부르크로 가서 당 신문을 찍는 인쇄소에 놓였습니다.', '1905년 · 페테르부르크'),
        ],
    };
    const barks = {
        start1: [line('semyon', '레버로 기계를 돌리세요. 찍은 것은 굴 문을 열어야 집으로 나옵니다.')],
        start2: [line('semyon', '오늘은 몫이 늘었습니다. 순사가 문을 두드리면 굴 문부터 닫으세요.')],
        start3: [line('semyon', '러시아어 판부터 찍습니다. 몫이 차면 기계를 멈추고 판을 바꾸세요.')],
        walk: [line('avel', '순사가 지나갑니다. 굴 문을 닫으세요.')],
        listen: [line('avel', '순사가 담 밑에 섰습니다. 굴 문을 닫고 천천히 돌리세요.')],
        cab: [line('semyon', '마부가 왔습니다. 굴 문을 닫고 대문을 여세요.')],
        police: [line('avel', '순사가 문을 두드립니다! 굴 문을 닫고 기계를 늦춘 뒤 문을 여세요.')],
        raid: [line('semyon', '순사가 의심합니다. 이쪽으로 옵니다!')],
        back: [line('avel', '순사가 되돌아옵니다! 굴 문을 닫으세요!')],
        wind: [line('avel', '바람이 붑니다. 지금은 소리가 멀리 안 갑니다.')],
        fire: [line('semyon', '유정에 불이 났습니다! 지금은 소리를 내지 마세요.')],
        formeRule: [line('sturua', '판은 기계를 멈추고 굴 문을 열어야 바꿀 수 있습니다.')],
        full: [line('sturua', '찍은 것이 가득 찼습니다. 굴 문을 여세요.')],
        empty: [line('sturua', '기계 방에 종이가 떨어졌습니다. 굴 문을 여세요.')],
        noPaper: [line('sturua', '집에도 종이가 없습니다. 마부를 기다려야 합니다.')],
        heard: [line('avel', '소리가 밖으로 샙니다!')],
        rule: [line('avel', '굴 문을 닫아야 대문이 열립니다.')],
        missed: [line('semyon', '마부가 그냥 갔습니다. 다음 마차를 기다리세요.')],
        passed: [line('semyon', '순사가 아무것도 못 찾고 갔습니다.')],
        quota: [line('semyon', '오늘 몫을 채웠습니다. 더 찍으면 더 좋습니다.')],
    };
    const endings = {
        bust: line('semyon', '기계 방을 들켰습니다. 인쇄소는 끝났습니다.'),
        watched: line('avel', '집이 감시당합니다. 인쇄소를 옮겨야 합니다.'),
        dawn: line('semyon', '날이 밝았는데 몫을 못 채웠습니다.'),
    };
    // 밤마다 찍는 것과 몫, 거리를 지나는 것(t는 밤이 시작하고 몇 초 뒤인가).
    // walk 지나가는 순사(back이면 지나갔다가 되돌아와 담 밑에 선다), listen 담 밑에 서는 순사,
    // cab 종이를 가져오고 인쇄물을 싣고 가는 마부, police 문을 두드리는 순사.
    // winds 카스피해 북풍(부는 동안 소리가 묻힌다), fires 유정 화재(타는 동안 의심이 두 배로 오르고, quiet가 아니면 순사 하나가 더 지나간다).
    // langs가 있으면 그 수만큼의 말로 고루 찍어야 한다(sheets가 말마다의 머리글).
    const nights = [
        { scene: 'intro', name: '선언', date: '1903년 가을', sheets: ['МАНИФЕСТЪ'], quota: 1000,
            visits: [{ t: 16, type: 'walk' }, { t: 40, type: 'cab' }, { t: 62, type: 'walk' }, { t: 92, type: 'cab' }],
            winds: [{ t: 26, len: 12 }, { t: 74, len: 12 }] },
        { scene: 'night2', name: '강령', date: '1904년 겨울', sheets: ['ПРОГРАММА'], quota: 1100,
            visits: [{ t: 8, type: 'walk', back: true }, { t: 42, type: 'cab' }, { t: 58, type: 'police' }, { t: 93, type: 'cab' }],
            winds: [{ t: 30, len: 10 }], fires: [{ t: 72, len: 16 }] },
        { scene: 'night3', name: '총파업', date: '1904년 12월', sheets: ['КО ВСѢМЪ РАБОЧИМЪ', 'ԲՈԼՈՐ ԲԱՆՈՒՈՐՆԵՐԻՆ', 'بوتون فعله‌لره'], langs: 3, quota: 900,
            visits: [{ t: 5, type: 'listen' }, { t: 20, type: 'walk', back: true }, { t: 46, type: 'police' }, { t: 66, type: 'cab' }, { t: 96, type: 'cab' }],
            winds: [{ t: 7, len: 12 }, { t: 78, len: 12 }], fires: [{ t: 30, len: 14, quiet: true }] },
    ];
    const langs = [['러시아어', '러'], ['아르메니아어', '아'], ['타타르어', '타']];
    // 화면이 쓰는 말({0}·{1}에 값이 들어간다).
    const words = {
        night: '{0} · {1}', sent: '{0} / {1}부', each: ' / 각 {0}부',
        walkCome: '순사가 온다', walkNear: '순사가 지나간다', listenCome: '순사가 온다', listenNear: '순사가 담 밑에서 듣는다',
        cabCome: '마차가 온다', cabKnock: '마부가 문을 두드린다 {0}', cabIn: '등유통에서 종이를 받고 인쇄물을 싣는다',
        policeCome: '순사가 문으로 온다', policeKnock: '순사가 문을 두드린다 {0}', policeIn: '순사가 집을 뒤진다 {0}', back: '순사가 되돌아온다!',
        heard: '소리가 들린다!', next: '다음 마차 {0}', wind: '북풍 · 소리가 묻힌다', fire: '유정 화재 · 의심 두 배',
        forme: '판 바꾸기 → {0}', formeBusy: '판을 갈아 끼운다',
        won: '세 밤을 찍어 냈다', bust: '인쇄소를 들켰다', watched: '집이 감시를 받는다', dawn: '날이 밝았다',
        stats: '내보낸 인쇄물 {0}부 · 수색 {1}번', lostStats: '{0} · 내보낸 인쇄물 {1}부', best: '최고 기록 {0} {1}부',
    };
    // English (/en/games/underground-press/): the same keys, line for line.
    const en = {
        cast: {
            krasin: { name: 'Leonid Krasin', role: '"Nikitich" · engineer building the power station' },
            lenin: { name: 'Vladimir Lenin', role: 'editorial board of Iskra' },
            krupskaya: { name: 'Nadezhda Krupskaya', role: 'secretary of the Iskra board' },
            gorky: { name: 'Maxim Gorky', role: 'writer' },
            komissarzhevskaya: { name: 'Vera Komissarzhevskaya', role: 'actress' },
            dzhaparidze: { name: 'Prokofy Dzhaparidze', role: '"Alyosha" · strike committee' },
            semyon: { name: 'Trifon Yenukidze', role: '"Semyon" · head of the press' },
            avel: { name: 'Avel Yenukidze', role: 'foreman of the printers' },
            sturua: { name: 'Vano Sturua', role: 'printer' },
            cabman: { name: 'The cabman', role: 'Semyon\'s friend · owner of the stables' },
            police: { name: 'The constable', role: 'on his beat' },
        },
        scenes: {
            intro: [
                line('lenin', 'We are sending Iskra to Baku. Do you have a printer there? If you do, we will send moulds of the pages, and you can print from them.', 'June 1901 · a letter from Munich to Baku'),
                line('krupskaya', 'In our books the Baku comrades go by a code name: "the Horses".', 'the address book of the Iskra board'),
                line('krasin', 'The moulds came hidden in the covers of a book. A picture book of tigers and snakes. The customs men noticed nothing.', 'the Baku customs house'),
                line('krasin', 'By day I build a power station. By night I look after this press. A tunnel under the cupboard leads to a room hidden inside the stables next door.', 'autumn 1903 · the Tatar quarter of Baku'),
                line('krasin', 'In that room stands a German printing machine. Tonight we print the manifesto of the party\'s Central Committee.'),
                line('semyon', 'There is one rule. We do not open the street door until the trapdoor is shut. The cabman takes the printed sheets away hidden in kerosene barrels.'),
            ],
            night2: [
                line('gorky', 'I gave money to the press too. And I brought in rich friends.', 'where the money came from'),
                line('komissarzhevskaya', 'The chief of the Baku gendarmes was a fan of mine. I performed at his house and sold costly tickets to the rich.', '1903 · on tour in Baku'),
                line('krasin', 'After the show a bouquet made of banknotes came up. I smelled it and said: "It smells of printer\'s ink."'),
                line('krasin', 'That money bought this machine. Tonight we print the party programme.', 'winter 1904 · Baku'),
                line('semyon', 'When an oil well catches fire the constables get jumpy. While it burns, suspicion grows twice as fast.'),
            ],
            night3: [
                line('krasin', 'I have malaria and must leave Baku. Semyon takes over the press.', '1904 · leaving Baku'),
                line('dzhaparidze', 'This morning the oil workers put down their tools. It is a general strike.', '13 December 1904 · the general strike'),
                line('dzhaparidze', 'Please print the leaflet "To All Workers". Russians, Armenians and Tatars work side by side in the oil fields. It must be in all three languages.'),
                line('semyon', 'We change the forme with the machine stopped and the trapdoor open. Give each language its share.'),
            ],
            outro: [
                line('dzhaparidze', 'The strike has won. We have a nine-hour day, in a signed agreement.', '30 December 1904'),
                line('semyon', 'This press was never found.', '1905 · Baku'),
                line('krasin', 'When the revolution came, the press came up from underground. The machine went to Petersburg, to the press that printed the party\'s newspaper.', '1905 · Petersburg'),
            ],
        },
        barks: {
            start1: [line('semyon', 'Run the machine with the lever. Printed sheets reach the house only when the trapdoor is open.')],
            start2: [line('semyon', 'Tonight we need more. If the constable knocks, shut the trapdoor first.')],
            start3: [line('semyon', 'Russian first. When its share is done, stop the machine and change the forme.')],
            walk: [line('avel', 'A constable is passing. Shut the trapdoor.')],
            listen: [line('avel', 'A constable has stopped by the wall. Shut the trapdoor and run slow.')],
            cab: [line('semyon', 'The cabman is here. Shut the trapdoor and open the door.')],
            police: [line('avel', 'The constable is knocking! Shut the trapdoor, slow the machine, then open the door.')],
            raid: [line('semyon', 'The constable suspects us. He is coming this way!')],
            back: [line('avel', 'The constable is coming back! Shut the trapdoor!')],
            wind: [line('avel', 'The wind is up. Right now the sound does not carry far.')],
            fire: [line('semyon', 'An oil well is on fire! Make no noise now.')],
            formeRule: [line('sturua', 'Stop the machine and open the trapdoor to change the forme.')],
            full: [line('sturua', 'The printed pile is full. Open the trapdoor.')],
            empty: [line('sturua', 'The machine room is out of paper. Open the trapdoor.')],
            noPaper: [line('sturua', 'No paper in the house either. We must wait for the cabman.')],
            heard: [line('avel', 'The sound is getting out!')],
            rule: [line('avel', 'The door opens only when the trapdoor is shut.')],
            missed: [line('semyon', 'The cabman has gone. Wait for the next cab.')],
            passed: [line('semyon', 'The constable found nothing and left.')],
            quota: [line('semyon', 'Tonight\'s share is done. More is better.')],
        },
        endings: {
            bust: line('semyon', 'They found the machine room. The press is finished.'),
            watched: line('avel', 'The house is being watched. The press must move.'),
            dawn: line('semyon', 'It is morning and the share is not done.'),
        },
        nightNames: [['The Manifesto', 'autumn 1903'], ['The Programme', 'winter 1904'], ['The General Strike', 'December 1904']],
        langs: [['Russian', 'Ru'], ['Armenian', 'Ar'], ['Tatar', 'Ta']],
        words: {
            night: '{0} · {1}', sent: '{0} / {1}', each: ' / {0} each',
            walkCome: 'A constable is coming', walkNear: 'A constable is passing', listenCome: 'A constable is coming', listenNear: 'A constable listens under the wall',
            cabCome: 'The cab is coming', cabKnock: 'The cabman knocks {0}', cabIn: 'Paper out of the kerosene barrels, printed sheets in',
            policeCome: 'A constable comes to the door', policeKnock: 'The constable knocks {0}', policeIn: 'The constable searches the house {0}', back: 'He is coming back!',
            heard: 'He can hear it!', next: 'Next cab {0}', wind: 'North wind · the sound is drowned', fire: 'A well on fire · suspicion doubled',
            forme: 'Change the forme → {0}', formeBusy: 'Changing the forme',
            won: 'Three nights printed', bust: 'The press is found', watched: 'The house is watched', dawn: 'Daylight',
            stats: '{0} sheets sent out · searched {1} times', lostStats: '{0} · {1} sheets sent out', best: 'Best {0} {1} sheets',
        },
    };
    const api = { cast, scenes, barks, endings, nights, langs, words, en };
    // In the page `this` is the window; under require() it is the module's exports.
    root.UndergroundPressScript = api;
})(this);
