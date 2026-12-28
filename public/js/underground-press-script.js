// 「지하 인쇄소」의 밤과 글: 등장인물, 대사, 밤마다 거리를 지나는 것들.
// 엔진(underground-press-engine.js)은 nights와 대사의 줄 수만 읽는다.
(function (root) {
    'use strict';
    // 바쿠의 지하 인쇄소 「니나」(1901~1905). 집과 기계, 규율은 레오니트 크라신의 회고(『지하의 볼셰비키』)와
    // 인쇄공 바노 스투루아의 회고를 따른다: 타타르 구역의 집, 벽장 밑 굴, 옆집 마구간 한가운데의 기계 방,
    // 지하로 내려앉는 콘크리트 굴 문, 아우크스부르크 공장의 속도 인쇄기, 굴 문을 감춘 뒤에만 여는 대문.
    // 밤 사이 장면에는 이 인쇄소에 손을 댄 널리 알려진 사람들이 나온다: 레닌의 1901년 편지(빈–타브리즈–바쿠 길, 지형),
    // 크룹스카야의 장부(바쿠 조직의 이름 「말들」), 고리키의 돈줄, 코미사르젭스카야의 1903년 바쿠 공연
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
            line('lenin', '『이스크라』는 빈과 타브리즈를 거쳐 바쿠로 보내오. 그곳에 솜씨 있는 인쇄공이 있소? 있다면 지형을 보내겠소. 거기서 판을 떠서 찍으시오.', '1901년 6월 · 뮌헨에서 바쿠로 온 편지'),
            line('krupskaya', '바쿠 조직은 우리 장부에 「말들」이라 적혀 있소. 연락을 맡은 갈페린은 「코냐가」요.', '『이스크라』 편집부의 주소록'),
            line('krasin', '지형은 기술 도감 표지 속에 숨겨 오기로 했소. 그런데 세관이 내준 것은 호랑이와 뱀 그림 도감이었소. 세관원이 졸고 있어 다행이었지.', '바쿠 세관'),
            line('krasin', '낮에는 바일로프 곶에서 발전소를 짓고, 밤에는 이 집을 돌보오. 벽장 밑 굴이 옆집 마구간 한가운데 숨은 방으로 이어지오.', '1903년 가을 · 바쿠 타타르 구역'),
            line('krasin', '기계는 아우크스부르크 공장의 속도 인쇄기요. 오늘 밤에는 2차 대회가 뽑은 중앙위원회의 첫 선언을 찍소. 필름으로 온 것을 발전소 암실에서 현상했소.'),
            line('semyon', '규율은 하나요. 굴 문을 감추기 전에는 대문을 열지 않소. 찍은 것은 날이 밝기 전에 마부가 등유통에 담아 싣고 나가오.'),
        ],
        night2: [
            line('gorky', '내 돈도 냈고, 넉넉한 사람들도 끌어들였소. 우파의 추루파가 바쿠로 다달이 돈을 부치게 된 것도 그 줄이오.', '인쇄소의 돈줄'),
            line('komissarzhevskaya', '바쿠 헌병대장이 제 숭배자였어요. 그 사람 집에서 부자들만 불러 공연했지요. 표는 쉰 루블부터였어요.', '1903년 · 바쿠 순회공연'),
            line('krasin', '공연이 끝나자 백 루블 지폐로 엮은 꽃다발이 올라왔소. 냄새를 맡아 보고 귀엣말을 했지. 「인쇄 잉크 냄새가 납니다.」'),
            line('krasin', '그렇게 모은 이삼천 루블이 이 기계가 되었소. 오늘은 당 강령과 2차 대회 결의를 찍소.', '1904년 겨울 · 바쿠'),
            line('semyon', '유정에 불이 붙으면 순사들이 곤두서오. 그동안은 소리 한 번이 두 번 몫이오. 지나간 순사가 되돌아오기도 하오.'),
        ],
        night3: [
            line('krasin', '말라리아가 나를 바쿠에서 내보내오. 모스크바 근처 모로조프 공장에서 발전소를 짓게 됐소. 인쇄소는 세묜이 맡소.', '1904년 · 바쿠를 떠나며'),
            line('dzhaparidze', '아침 여섯 시에 발라하니에서 일손을 놓았소. 노벨, 만타쇼프, 비비헤이바트가 따라 섰고 발전소도 섰소.', '1904년 12월 13일 · 총파업'),
            line('dzhaparidze', '위원회의 전단 「모든 노동자에게」요. 유전에서는 러시아 사람, 아르메니아 사람, 타타르 사람이 함께 일하오. 세 말로 찍어 주시오.'),
            line('semyon', '판은 기계를 세우고 굴 문을 연 채로 갈아 끼우오. 세 말을 고루 채워야 하오.'),
        ],
        outro: [
            line('dzhaparidze', '발전소에서 계약서에 서명했소. 하루 아홉 시간, 밤 교대와 시추조는 여덟 시간이오.', '1904년 12월 30일'),
            line('semyon', '이 집은 끝내 들키지 않았소.', '1905년 · 바쿠'),
            line('krasin', '혁명으로 인쇄소는 지상으로 올라왔소. 「델로」 인쇄소에서 『노바야 지즌』을 찍는 윤전기 옆에, 작지만 맵시 있는 그 아우크스부르크 기계가 서 있소.', '1905년 · 페테르부르크'),
        ],
    };
    const barks = {
        start1: [line('semyon', '레버로 기계를 돌리시오. 찍은 것은 굴 문을 열어야 집으로 나오오.')],
        start2: [line('semyon', '몫이 늘었소. 순사가 문을 두드리면 굴 문부터 닫으시오.')],
        start3: [line('semyon', '러시아어 판부터요. 몫이 차면 기계를 세우고 판을 바꾸시오.')],
        walk: [line('avel', '순사가 지나가오. 굴 문을 닫으시오. 닫으면 소리가 골목까지 못 가오.')],
        listen: [line('avel', '순사가 담 밑에 서오. 굴 문을 닫고 천천히 돌리시오.')],
        cab: [line('semyon', '마부요. 굴 문부터 닫고 대문을 여시오. 종이를 받고 찍은 것을 내보내오.')],
        police: [line('avel', '순사가 문을 두드리오! 굴 문을 닫고, 기계를 늦추고, 문을 여시오.')],
        raid: [line('semyon', '수상히 여긴 모양이오. 순사가 이리로 오오!')],
        back: [line('avel', '순사가 되돌아오오! 굴 문을 닫으시오!')],
        wind: [line('avel', '북풍이 부오. 바람이 부는 동안은 소리가 절반도 못 가오.')],
        fire: [line('semyon', '유정에 불이 붙었소! 순사들이 곤두섰으니 소리를 내지 마시오.')],
        formeRule: [line('sturua', '판은 기계 세우고 굴 문 열어야 간다.')],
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
                line('lenin', 'We are sending Iskra to Baku by way of Vienna and Tabriz. Have you an experienced printer there? If so we shall send matrices: cast the plates from them and print.', 'June 1901 · a letter from Munich to Baku'),
                line('krupskaya', 'In our books the Baku organisation is entered as "the Horses". Galperin, who keeps the link, is "the Nag".', 'the address book of the Iskra board'),
                line('krasin', 'The matrices were to come hidden in the covers of a technical atlas. What the customs handed me was an atlas of tigers and snakes. Luckily the officials were half asleep.', 'the Baku customs house'),
                line('krasin', 'By day I build the power station on Bailov Point; by night I look after this house. A passage under the cupboard leads to a room hidden in the middle of the stables next door.', 'autumn 1903 · the Tatar quarter of Baku'),
                line('krasin', 'The machine is a fast press from the Augsburg works. Tonight we print the first manifesto of the Central Committee chosen at the Second Congress. It came on film; I developed it in the darkroom at the station.'),
                line('semyon', 'There is one rule. The street door is not opened before the trapdoor is hidden. Before light the cabman takes the sheets away in kerosene barrels.'),
            ],
            night2: [
                line('gorky', 'I gave my own money and brought in people of means. It was through that thread that Tsyurupa in Ufa came to send money to Baku every month.', 'where the money came from'),
                line('komissarzhevskaya', 'The chief of the Baku gendarmes was an admirer of mine. I played at his house, for the rich only. Tickets from fifty rubles.', '1903 · on tour in Baku'),
                line('krasin', 'After the performance a bouquet came up, made of hundred-ruble notes. I smelled it and said in her ear: "It smells of printer\'s ink."'),
                line('krasin', 'The two or three thousand rubles gathered that way became this machine. Tonight, the party programme and the resolutions of the Second Congress.', 'winter 1904 · Baku'),
                line('semyon', 'When a well catches fire every constable is on edge: while it burns, one sound counts for two. And one who has passed may turn back.'),
            ],
            night3: [
                line('krasin', 'Malaria is sending me away from Baku. I am to build a power station at Morozov\'s mill near Moscow. Semyon has the press.', '1904 · leaving Baku'),
                line('dzhaparidze', 'At six in the morning Balakhany put down its tools. Nobel\'s, Mantashev\'s and Bibi-Heybat followed, and the power station has stopped.', '13 December 1904 · the general strike'),
                line('dzhaparidze', 'The committee\'s leaflet, "To All Workers". In the fields Russians, Armenians and Tatars work side by side. Print it in the three tongues.'),
                line('semyon', 'The forme is changed with the machine stopped and the trapdoor open. All three tongues must have their share.'),
            ],
            outro: [
                line('dzhaparidze', 'The agreement was signed at the power station. A nine-hour day; eight for the night shift and the drilling crews.', '30 December 1904'),
                line('semyon', 'This house was never found.', '1905 · Baku'),
                line('krasin', 'With the revolution the press came up into the open. At the Delo press, beside the rotary that prints Novaya Zhizn, stands that small but handsome Augsburg machine.', '1905 · Petersburg'),
            ],
        },
        barks: {
            start1: [line('semyon', 'Run the machine with the lever. Printed sheets reach the house only with the trapdoor open.')],
            start2: [line('semyon', 'More is asked tonight. If the constable knocks, shut the trapdoor first.')],
            start3: [line('semyon', 'The Russian forme first. When its share is done, stop the machine and change the forme.')],
            walk: [line('avel', 'A constable is passing. Shut the trapdoor: shut, the sound does not reach the lane.')],
            listen: [line('avel', 'A constable stops under the wall. Shut the trapdoor and run her slow.')],
            cab: [line('semyon', 'The cabman. Shut the trapdoor, then open the door. Paper comes in, printed sheets go out.')],
            police: [line('avel', 'The constable is knocking! Shut the trapdoor, slow the machine, open the door.')],
            raid: [line('semyon', 'He suspects something. He is coming to the door!')],
            back: [line('avel', 'He is coming back! Shut the trapdoor!')],
            wind: [line('avel', 'The north wind is up. While it blows the sound carries less than half as far.')],
            fire: [line('semyon', 'A well is on fire! Every constable is on edge: not a sound.')],
            formeRule: [line('sturua', 'Forme goes down only with machine stopped and trapdoor open.')],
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
