// 「장갑열차」의 판과 글: 등장인물, 대사, 선로 위에 놓인 것들.
// 엔진(armored-train-engine.js)은 level·supplies와 대사의 줄 수만 읽는다.
(function (root) {
    'use strict';
    // 이름은 영화 〈붉은 광장〉(1970) 둘째 이야기에서 빌렸다: 사단장 쿠타소프, 콤미사르 아멜린,
    // 장갑열차를 지휘하는 수병 콜초프. 이야기와 대사는 이 게임의 것이다. 영화에 이름이 없는 사람은 직함만 둔다.
    const cast = {
        kutasov: { name: '쿠타소프', role: '사단장' },
        amelin: { name: '아멜린', role: '콤미사르' },
        koltsov: { name: '콜초프', role: '장갑열차 지휘관' },
        driver: { name: '기관사', role: '' },
        worker: { name: '철도 노동자', role: '스텝나야' },
        colonel: { name: '백군 대령', role: '의용군 장갑열차' },
    };
    const line = (who, text) => ({ who, text });
    const scenes = {
        intro: [
            line('kutasov', '스텝나야 분기역이 포위됐다. 철도 노동자 연대가 사흘째 버티고 있다.'),
            line('kutasov', '콜초프, 자네 장갑열차로 포탄을 실어다 주게. 선로가 온전하리란 보장은 없네.'),
            line('koltsov', '수병한테 그쯤이야! 포탑 둘 다 준비됐소.'),
            line('amelin', '석탄은 딱 갈 만큼뿐입니다. 꾸물거리면 벌판 한가운데서 섭니다.'),
        ],
        station1: [
            line('driver', '급수역이오. 물 채울 동안만 서겠소.'),
            line('amelin', '실을 수 있는 건 하나뿐입니다. 고르십시오.'),
        ],
        after1: [
            line('amelin', '이 앞은 의용군 포병이 자리 잡은 구역입니다. 강의 철교도 노릴 겁니다.'),
        ],
        station2: [
            line('amelin', '스텝나야에서 전신이 왔습니다. 「탄약 바닥. 아직 버틴다.」'),
            line('driver', '마지막 급수요. 하나 고르시오.'),
        ],
        after2: [
            line('koltsov', '해가 진다. 저 앞 하늘이 벌건데… 스텝나야가 타고 있군.'),
        ],
        outro: [
            line('worker', '왔구나, 정말 왔어! 마지막 상자를 막 뜯은 참이었어요.'),
            line('amelin', '포탄을 내립니다. 스텝나야는 넘어가지 않습니다.'),
            line('koltsov', '봤소, 콤미사르? 수병은 약속을 지킨다니까.'),
        ],
    };
    const barks = {
        start: [line('driver', '레버를 올리시오. 가 봅시다.')],
        breakAhead: [line('driver', '앞에 선로가 끊겼소! 미리 속도를 줄여 그 앞에 세우시오.')],
        repairStart: [line('amelin', '수리반 하차! 다 이을 때까지 열차를 세워 둡니다.')],
        repairBlocked: [line('amelin', '기병이 붙어서 수리반이 못 나갑니다!')],
        nestAhead: [line('koltsov', '참호에 기관총이다! 쏠 곳을 누르면 그리로 쏜다.')],
        cavAhead: [line('koltsov', '기병이다! 붙으면 기관총이 맡는다. 멀리 있을 때 포로 흩어라.')],
        blockAhead: [line('driver', '통나무로 막아 놨군. 포로 부수든가, 천천히 밀고 가든가.')],
        gunAhead: [line('amelin', '적 포대! 선로에 붉은 표적이 뜨면 속도를 바꿔 피하십시오.')],
        firstHit: [line('driver', '맞았소! 장갑이 다 뚫리면 끝이오.')],
        lowHp: [line('amelin', '장갑이 얼마 안 남았습니다. 다음 포격은 꼭 피해야 합니다.')],
        lowCoal: [line('driver', '석탄이 바닥을 보이오. 서두르시오.')],
        noAmmo: [line('koltsov', '포탄이 떨어졌다!')],
        derail: [line('driver', '탈선이오! 다시 올리려면 한참 걸리오.')],
        bridgeAhead: [line('amelin', '철교에 폭약을 달고 있습니다! 전속력으로 다가가 쏘십시오!')],
        bridgeSaved: [line('koltsov', '공병을 잡았다! 다리는 무사하다.')],
        bridgeBlown: [line('driver', '다리가 내려앉았소. 다시 놓으려면 오래 걸리오.')],
        bossAhead: [line('koltsov', '옆 선로에 백군 장갑열차다!'), line('colonel', '붉은 열차에 알린다. 기관을 멈추고 백기를 올려라.'), line('koltsov', '답은 포로 해 주지.')],
        bossDown: [line('koltsov', '적 열차가 탄다! 해냈다!')],
        lastLeg: [line('amelin', '스텝나야의 급수탑이 보입니다. 조금만 더!')],
    };
    const endings = {
        armor: line('amelin', '열차를 버립니다. 걸어서라도 스텝나야로 갑니다.'),
        coal: line('driver', '불이 꺼졌소. 여기까지요.'),
    };
    const supplies = [
        { id: 'armor', label: '장갑판 수리', gain: '장갑 +35', hp: 35 },
        { id: 'ammo', label: '포탄 상자', gain: '포탄 +25', ammo: 25 },
        { id: 'coal', label: '석탄', gain: '석탄 +40', coal: 40 },
    ];
    const acts = ['출발', '포화', '돌파'];
    // s: 선로를 따라 잰 자리(m), d: 선로 옆으로 벗어난 거리(+는 화면 앞쪽). wake: 열차가 이 자리에 오면 움직인다.
    const level = [
        { type: 'bark', s: 30, say: 'start' },
        { type: 'bark', s: 170, say: 'breakAhead' },
        { type: 'break', s: 340 },
        { type: 'bark', s: 430, say: 'nestAhead' },
        { type: 'nest', s: 560, d: 20 },
        { type: 'cav', s: 800, d: -70, n: 3, wake: 640, say: 'cavAhead' },
        { type: 'bark', s: 800, say: 'blockAhead' },
        { type: 'block', s: 930 },
        { type: 'bark', s: 950, say: 'gunAhead' },
        { type: 'gun', s: 1080, d: -42 },
        { type: 'station', s: 1260, scene: 'station1', after: 'after1', name: '급수역' },

        { type: 'gun', s: 1450, d: 46 },
        { type: 'gun', s: 1500, d: -40 },
        { type: 'nest', s: 1640, d: -22 },
        { type: 'break', s: 1700 },
        { type: 'cav', s: 1760, d: -75, n: 4, wake: 1655 },
        { type: 'cav', s: 1960, d: 70, n: 4, wake: 1800 },
        { type: 'gun', s: 2020, d: -44 },
        { type: 'gun', s: 2060, d: 40 },
        { type: 'bridge', s: 2400, len: 80 },
        { type: 'sappers', s: 2404, wake: 2120, say: 'bridgeAhead' },
        { type: 'nest', s: 2600, d: 18 },
        { type: 'block', s: 2640 },
        { type: 'nest', s: 2670, d: -20 },
        { type: 'station', s: 2860, scene: 'station2', after: 'after2', name: '간이역' },

        { type: 'gun', s: 3030, d: -46 },
        { type: 'gun', s: 3060, d: 44 },
        { type: 'gun', s: 3100, d: -50 },
        { type: 'cav', s: 3300, d: 72, n: 3, wake: 3150 },
        { type: 'cav', s: 3300, d: -72, n: 3, wake: 3150 },
        { type: 'nest', s: 3420, d: 22 },
        { type: 'break', s: 3460 },
        { type: 'gun', s: 3520, d: -40 },
        { type: 'boss', s: 3760, d: -16, wake: 3600, say: 'bossAhead' },
        { type: 'siding', s: 3560, len: 720, d: -16 },
        { type: 'break', s: 3960 },
        { type: 'nest', s: 4120, d: 20 },
        { type: 'bark', s: 4150, say: 'lastLeg' },
        { type: 'station', s: 4400, scene: 'outro', final: true, name: '스텝나야' },
    ];
    const api = { cast, scenes, barks, endings, supplies, acts, level, length: 4400 };
    // In the page `this` is the window; under require() it is the module's exports.
    root.ArmoredTrainScript = api;
})(this);
