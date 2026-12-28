// 「지하 인쇄소」의 밤과 글: 등장인물, 대사, 밤마다 거리를 지나는 것들.
// 엔진(underground-press-engine.js)은 nights와 대사의 줄 수만 읽는다.
(function (root) {
    'use strict';
    // 바쿠의 지하 인쇄소 「니나」(1901~1905). 인물과 집, 기계, 규율은 레오니트 크라신의 회고
    // (『지하의 볼셰비키』에 실린 글)와 인쇄공 바노 스투루아의 회고를 따른다:
    // 라도 케츠호벨리가 위조한 허가증으로 시작했고, 뒤를 이은 트리폰 예누키제(「세묜」)가 타타르 구역의 집으로
    // 옮겨 아우크스부르크 공장의 속도 인쇄기를 들였다. 기계 방은 옆집 마구간·곳간 건물 한가운데 있고,
    // 인쇄공들이 사는 집의 벽장에서 굴로 이어진다. 굴 문은 지하로 내려앉는 콘크리트 덩어리다.
    // 대문은 굴 문을 감추고 모두 제자리에 선 뒤에만 연다. 인쇄공은 집 밖에 나가지 못하고 휴가는 바쿠 밖에서 쓴다.
    // 게임이 보탠 것은 순사의 순찰과 수색(이 집은 끝내 들키지 않았다), 밤마다의 몫, 셋째 밤의 총파업 전단이다.
    const cast = {
        semyon: { name: '트리폰 예누키제', role: '「세묜」 · 인쇄소 책임자' },
        krasin: { name: '레오니트 크라신', role: '「니키티치」 · 발전소 건설 기사' },
        avel: { name: '아벨 예누키제', role: '인쇄공들의 조장' },
        sturua: { name: '바노 스투루아', role: '인쇄공' },
        cabman: { name: '마부', role: '세묜의 친구 · 마구간 주인' },
        police: { name: '순사', role: '구역 순찰' },
    };
    const line = (who, text) => ({ who, text });
    const scenes = {
        intro: [
            line('semyon', '바쿠 타타르 구역의 새 집이오. 이 골목 사람들은 경찰을 반기지 않소.'),
            line('sturua', '벽장 바닥에서 옆집 마구간 한가운데까지 굴을 팠다. 달포 반 걸렸다. 굴 문은 콘크리트라, 올리면 그냥 바닥이다.'),
            line('krasin', '기계는 아우크스부르크 공장의 속도 인쇄기요. 코제렌코와 내가 이삼천 루블을 모아 외국에서 들여왔소.'),
            line('avel', '규율은 하나요. 굴 문을 감추고 모두 제자리에 서기 전에는 대문을 열지 않소.'),
            line('krasin', '오늘 밤 찍을 것은 2차 대회가 뽑은 중앙위원회의 첫 선언이오. 제네바에서 사진 필름으로 왔기에 발전소 암실에서 현상했소.'),
            line('semyon', '찍은 것은 날이 밝기 전에 마부가 싣고 나가오. 돌리시오.'),
        ],
        night2: [
            line('avel', '이 인쇄소는 라도 케츠호벨리가 시작했소. 지사의 허가증 없이는 기계도 종이도 살 수 없었소.'),
            line('semyon', '라도는 옐리사베트폴 지사의 허가증을 손수 써서 서명하고, 그 사본을 바쿠 공증인에게 인증받았소. 가짜 서명이 하나도 없는 서류가 됐지.'),
            line('avel', '그 라도가 지난여름 트빌리시 메테히 감옥에서 죽임을 당했소.'),
            line('krasin', '『이스크라』 지형은 기술 도감 표지 속에 숨겨 오기로 했소. 그런데 세관에 가 보니 호랑이와 뱀 그림 도감이었소. 세관원이 졸고 있어 다행이었지.'),
            line('semyon', '오늘은 당 강령과 2차 대회 결의요. 요즘 순사가 집집이 문을 두드리고, 지나갔다가 되돌아오기도 하오.'),
        ],
        night3: [
            line('semyon', '니키티치는 말라리아로 바쿠를 떠났소. 모스크바 근처 모로조프 공장에서 발전소를 짓는다 하오.'),
            line('sturua', '나는 다음 주가 휴가다. 바쿠에서는 못 쓴다. 저녁 기차로 바투미에 가서 쓰고 온다.'),
            line('avel', '유전이 총파업에 들어갔소. 오늘 밤 전단은 내일 아침 유전과 공장에 뿌려져야 하오.'),
            line('semyon', '순사가 늘었소. 담 밑에 서서 귀를 대는 자도 있으니, 그때는 천천히 돌리시오.'),
        ],
        outro: [
            line('semyon', '이 집은 끝내 들키지 않았소.'),
            line('avel', '혁명으로 인쇄소가 지상으로 나가오. 기계도 사람도 페테르부르크로 가오.'),
            line('krasin', '「델로」 인쇄소에서 『노바야 지즌』을 찍는 윤전기 옆에, 작지만 맵시 있는 이 아우크스부르크 기계가 설 것이오.'),
        ],
    };
    const barks = {
        start1: [line('semyon', '레버로 기계를 돌리시오. 찍은 것은 굴 문을 열어야 집으로 나오오.')],
        start2: [line('semyon', '몫이 늘었소. 순사가 문을 두드리면 굴 문부터 닫으시오.')],
        start3: [line('avel', '오늘 밤은 순찰이 잦소. 마부가 오기 전에 찍은 것을 집에 내놓으시오.')],
        walk: [line('avel', '순사가 지나가오. 굴 문을 닫으시오. 닫으면 소리가 골목까지 못 가오.')],
        listen: [line('avel', '순사가 담 밑에 서오. 굴 문을 닫고 천천히 돌리시오.')],
        cab: [line('semyon', '마부요. 굴 문부터 닫고 대문을 여시오. 종이를 받고 찍은 것을 내보내오.')],
        police: [line('avel', '순사가 문을 두드리오! 굴 문을 닫고, 기계를 늦추고, 문을 여시오.')],
        raid: [line('semyon', '수상히 여긴 모양이오. 순사가 이리로 오오!')],
        back: [line('avel', '순사가 되돌아오오! 굴 문을 닫으시오!')],
        full: [line('sturua', '찍은 게 방에 가득 찼다. 굴 문 열어라.')],
        empty: [line('sturua', '종이 떨어졌다. 굴 문 열어 들여와라.')],
        noPaper: [line('sturua', '집에도 종이가 없다. 마부가 와야 한다.')],
        heard: [line('avel', '소리가 밖으로 새오!')],
        rule: [line('avel', '굴 문을 감추기 전에는 대문을 열지 않소.')],
        missed: [line('semyon', '마부가 그냥 갔소. 다음에 올 때까지 기다려야 하오.')],
        passed: [line('semyon', '아무것도 못 찾고 갔소. 건물을 자로 재 보지 않고는 저 방을 모르오.')],
        quota: [line('semyon', '오늘 몫은 채웠소. 더 찍으면 더 좋소.')],
    };
    const endings = {
        bust: line('semyon', '기계 방을 들켰소. 「니나」는 여기까지요.'),
        watched: line('avel', '이 집은 이제 감시를 받소. 인쇄소를 옮겨야 하오.'),
        dawn: line('semyon', '날이 밝았는데 몫을 못 채웠소. 동무들이 빈손으로 기다리오.'),
    };
    // 밤마다 찍는 것과 몫, 거리를 지나는 것(t는 밤이 시작하고 몇 초 뒤인가).
    // walk 지나가는 순사(back이면 지나갔다가 되돌아와 담 밑에 선다), listen 담 밑에 서는 순사, cab 종이를 가져오고 인쇄물을 싣고 가는 마부, police 문을 두드리는 순사.
    const nights = [
        { scene: 'intro', name: '선언', date: '1903년 가을', sheet: 'МАНИФЕСТЪ', quota: 1000, visits: [
            { t: 16, type: 'walk' }, { t: 40, type: 'cab' }, { t: 62, type: 'walk' }, { t: 92, type: 'cab' },
        ] },
        { scene: 'night2', name: '강령', date: '1904년 겨울', sheet: 'ПРОГРАММА', quota: 1100, visits: [
            { t: 8, type: 'walk', back: true }, { t: 42, type: 'cab' }, { t: 58, type: 'police' }, { t: 78, type: 'walk' }, { t: 93, type: 'cab' },
        ] },
        { scene: 'night3', name: '총파업', date: '1904년 12월', sheet: 'КО ВСѢМЪ РАБОЧИМЪ', quota: 1200, visits: [
            { t: 5, type: 'listen' }, { t: 20, type: 'walk', back: true }, { t: 46, type: 'cab' }, { t: 58, type: 'police' }, { t: 77, type: 'listen' }, { t: 94, type: 'cab' },
        ] },
    ];
    // 화면이 쓰는 말({0}·{1}에 값이 들어간다).
    const words = {
        night: '{0} · {1}', sent: '{0} / {1}부',
        walkCome: '순사가 온다', walkNear: '순사가 지나간다', listenCome: '순사가 온다', listenNear: '순사가 담 밑에서 듣는다',
        cabCome: '마차가 온다', cabKnock: '마부가 문을 두드린다 {0}', cabIn: '종이를 받고 인쇄물을 싣는다',
        policeCome: '순사가 문으로 온다', policeKnock: '순사가 문을 두드린다 {0}', policeIn: '순사가 집을 뒤진다 {0}', back: '순사가 되돌아온다!',
        heard: '소리가 들린다!', next: '다음 마차 {0}',
        won: '세 밤을 찍어 냈다', bust: '인쇄소를 들켰다', watched: '집이 감시를 받는다', dawn: '날이 밝았다',
        stats: '내보낸 인쇄물 {0}부 · 수색 {1}번', lostStats: '{0} · 내보낸 인쇄물 {1}부', best: '최고 기록 {0} {1}부',
    };
    // English (/en/games/underground-press/): the same keys, line for line.
    const en = {
        cast: {
            semyon: { name: 'Trifon Yenukidze', role: '"Semyon" · head of the press' },
            krasin: { name: 'Leonid Krasin', role: '"Nikitich" · engineer building the power station' },
            avel: { name: 'Avel Yenukidze', role: 'foreman of the printers' },
            sturua: { name: 'Vano Sturua', role: 'printer' },
            cabman: { name: 'The cabman', role: 'Semyon\'s friend · owner of the stables' },
            police: { name: 'The constable', role: 'on his beat' },
        },
        scenes: {
            intro: [
                line('semyon', 'The new house, in the Tatar quarter of Baku. People in these lanes have no love for the police.'),
                line('sturua', 'We dug from the cupboard floor to the middle of the stables next door. Six weeks. The trapdoor is concrete: raised, it is just floor.'),
                line('krasin', 'The machine is a fast press from the Augsburg works. Kozerenko and I scraped together two or three thousand rubles and had it sent from abroad.'),
                line('avel', 'There is one rule. The street door is not opened until the trapdoor is hidden and every man is at his place.'),
                line('krasin', 'Tonight we print the first manifesto of the Central Committee chosen at the Second Congress. It came from Geneva on photographic film; I developed it in the darkroom at the power station.'),
                line('semyon', 'The cabman takes the printed sheets out before light. Start her up.'),
            ],
            night2: [
                line('avel', 'Lado Ketskhoveli began this press. Without a governor\'s permit you could buy neither a machine nor paper.'),
                line('semyon', 'Lado wrote himself a permit from the governor of Yelisavetpol and signed it, then had a Baku notary certify a copy. A paper without one forged signature on it.'),
                line('avel', 'Last summer that same Lado was killed in the Metekhi prison in Tiflis.'),
                line('krasin', 'The matrices of Iskra were to come hidden in the covers of a technical atlas. At the customs house I was handed an atlas of tigers and snakes. Luckily the officials were half asleep.'),
                line('semyon', 'Tonight, the party programme and the resolutions of the Second Congress. The constable has been knocking at every door lately, and turning back after he has passed.'),
            ],
            night3: [
                line('semyon', 'Nikitich has left Baku with malaria. They say he is building a power station at Morozov\'s mill near Moscow.'),
                line('sturua', 'My leave is next week. Not to be spent in Baku. Evening train to Batum, and back when it is over.'),
                line('avel', 'The oilfields are out on general strike. Tonight\'s leaflets must be in the fields and works by morning.'),
                line('semyon', 'There are more constables now. Some stand under the wall and listen. Run her slow when they do.'),
            ],
            outro: [
                line('semyon', 'This house was never found.'),
                line('avel', 'With the revolution the press comes up into the open. Machine and men go to Petersburg.'),
                line('krasin', 'At the Delo press, beside the rotary that prints Novaya Zhizn, will stand this small but handsome Augsburg machine.'),
            ],
        },
        barks: {
            start1: [line('semyon', 'Run the machine with the lever. Printed sheets reach the house only with the trapdoor open.')],
            start2: [line('semyon', 'More is asked tonight. If the constable knocks, shut the trapdoor first.')],
            start3: [line('avel', 'The patrols are thick tonight. Have the sheets in the house before the cabman comes.')],
            walk: [line('avel', 'A constable is passing. Shut the trapdoor: shut, the sound does not reach the lane.')],
            listen: [line('avel', 'A constable stops under the wall. Shut the trapdoor and run her slow.')],
            cab: [line('semyon', 'The cabman. Shut the trapdoor, then open the door. Paper comes in, printed sheets go out.')],
            police: [line('avel', 'The constable is knocking! Shut the trapdoor, slow the machine, open the door.')],
            raid: [line('semyon', 'He suspects something. He is coming to the door!')],
            back: [line('avel', 'He is coming back! Shut the trapdoor!')],
            full: [line('sturua', 'Room is full of printed sheets. Open the trapdoor.')],
            empty: [line('sturua', 'Out of paper. Open the trapdoor and bring it in.')],
            noPaper: [line('sturua', 'No paper in the house either. We wait for the cabman.')],
            heard: [line('avel', 'The sound is getting out!')],
            rule: [line('avel', 'The door is not opened before the trapdoor is hidden.')],
            missed: [line('semyon', 'The cabman has gone. We wait till he comes again.')],
            passed: [line('semyon', 'He found nothing and left. Without measuring the building nobody finds that room.')],
            quota: [line('semyon', 'Tonight\'s share is done. More is better.')],
        },
        endings: {
            bust: line('semyon', 'They have found the machine room. That is the end of Nina.'),
            watched: line('avel', 'The house is watched now. The press must move.'),
            dawn: line('semyon', 'It is light and the share is not done. The comrades wait empty-handed.'),
        },
        nightNames: [['The Manifesto', 'autumn 1903'], ['The Programme', 'winter 1904'], ['The General Strike', 'December 1904']],
        words: {
            night: '{0} · {1}', sent: '{0} / {1}',
            walkCome: 'A constable is coming', walkNear: 'A constable is passing', listenCome: 'A constable is coming', listenNear: 'A constable listens under the wall',
            cabCome: 'The cab is coming', cabKnock: 'The cabman knocks {0}', cabIn: 'Paper in, printed sheets out',
            policeCome: 'A constable comes to the door', policeKnock: 'The constable knocks {0}', policeIn: 'The constable searches the house {0}', back: 'He is coming back!',
            heard: 'He can hear it!', next: 'Next cab {0}',
            won: 'Three nights printed', bust: 'The press is found', watched: 'The house is watched', dawn: 'Daylight',
            stats: '{0} sheets sent out · searched {1} times', lostStats: '{0} · {1} sheets sent out', best: 'Best {0} {1} sheets',
        },
    };
    const api = { cast, scenes, barks, endings, nights, words, en };
    // In the page `this` is the window; under require() it is the module's exports.
    root.UndergroundPressScript = api;
})(this);
