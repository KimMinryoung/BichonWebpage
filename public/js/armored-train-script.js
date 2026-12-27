// 「장갑열차」의 판과 글: 등장인물, 대사, 선로 위에 놓인 것들.
// 엔진(armored-train-engine.js)은 level·supplies와 대사의 줄 수만 읽는다.
(function (root) {
    'use strict';
    // 인물·열차·작전은 영화 〈붉은 광장〉(1970) 둘째 이야기의 각본(둔스키·프리드)에서 가져왔다:
    // 사단장 쿠타소프는 장갑열차 「붉은 바랴크」가 철교를 빼앗아 강을 건너게 하고, 백군이 그리로 몰리는 동안
    // 다른 곳에서 강을 건넌다. 콤미사르 아멜린은 그것을 알고 열차에 탄다. 말씨도 각본을 따른다:
    // 쿠타소프는 하게체에 「디마」, 아멜린은 조용한 합쇼체, 수병 볼로댜는 책에서 배운 꾸민 말의 하오체,
    // 에스토니아인 우노는 토막 난 짧은 말, 벨라루스인 카르푸쇼노크는 투박한 반말.
    // 영화에 없는 것은 역과 백군 장갑열차다(영화에서는 장갑차와 들이받는 기관차가 온다).
    const cast = {
        kutasov: { name: '쿠타소프', role: '사단장' },
        amelin: { name: '아멜린', role: '사단 콤미사르' },
        koltsov: { name: '수병 볼로댜', role: '「붉은 바랴크」 지휘관' },
        uno: { name: '우노 파르츠', role: '에스토니아인 병사' },
        karpushonok: { name: '카르푸쇼노크', role: '벨라루스인 병사' },
        fortunatov: { name: '포르투나토프', role: '백군 기병 대위' },
    };
    const line = (who, text) => ({ who, text });
    const scenes = {
        intro: [
            line('kutasov', '장갑열차 「붉은 바랴크」가 철교를 빼앗아 강을 건너네. 백군은 거기가 주공인 줄 알 걸세.'),
            line('amelin', '진짜 공세는 다른 데서 하고요. …그럼 열차에 탄 동무들은 어떻게 됩니까?'),
            line('kutasov', '버틸 수 있는 데까지 버티네. 이건 전쟁일세, 디마.'),
            line('amelin', '그러면 저도 그 열차로 갑니다.'),
            line('koltsov', '콤미사르, 열차 안에서는 내가 주인이오. 눈부신 함대식 질서를 세워 놨소.'),
        ],
        station1: [
            line('uno', '급수역. 물 채울 동안만 선다.'),
            line('amelin', '실을 수 있는 건 하나뿐입니다. 고르십시오.'),
        ],
        after1: [
            line('amelin', '눈 덮인 숲이 끝납니다. 강가 들판에서는 숨을 데가 없고, 철교는 백군 포대 너머에 있습니다.'),
        ],
        station2: [
            line('amelin', '강을 건넜습니다. 여기서부터는 콜차크의 땅, 스텝과 광산 마을입니다.'),
            line('uno', '마지막 급수. 하나 골라라.'),
        ],
        after2: [
            line('koltsov', '콤미사르, 지원군은 왜 안 오는 거요? 쿠타소프 그자 목을 비틀어야겠소!'),
            line('amelin', '…백군이 사방에서 이리로 몰려옵니다. 포크롭스코예까지 밀고 갑니다.'),
        ],
        outro: [
            line('koltsov', '이제 알겠소. 지원군은 처음부터 안 오는 거였군. 쿠타소프, 그 늑대 사냥개…'),
            line('amelin', '들립니까, 상류의 포성. 사단이 강을 건너고 있습니다.'),
            line('koltsov', '그럼 우리가 열쇠였소. 승리로 가는 뻑뻑한 문을 연 열쇠.'),
        ],
    };
    const barks = {
        start: [line('koltsov', '기관실, 전진! 레버를 올리시오. 석탄은 딱 갈 만큼뿐이오.')],
        breakAhead: [line('uno', '앞에 선로 끊겼다. 미리 속도 줄여, 그 앞에 세워라.')],
        repairStart: [line('karpushonok', '침목 내려라, 레일 내려라! 다 이을 때까지 열차는 꼼짝 마라.')],
        repairBlocked: [line('karpushonok', '기병이 붙어서 못 내려간다!')],
        nestAhead: [line('koltsov', '참호에 기관총이오! 쏠 곳을 누르면 포가 그리로 쏘오.')],
        cavAhead: [line('amelin', '콜차크 기병입니다! 붙으면 기관총이 맡습니다. 멀리 있을 때 포로 흩으십시오.')],
        blockAhead: [line('uno', '통나무로 막았다. 포로 부수든가, 천천히 밀든가.')],
        gunAhead: [line('amelin', '백군 포대! 선로에 붉은 표적이 뜨면 속도를 바꿔 피하십시오.')],
        firstHit: [line('koltsov', '맞았소! 장갑이 다 뚫리면 바랴크도 끝이오.')],
        lowHp: [line('amelin', '장갑이 얼마 안 남았습니다. 다음 포격은 꼭 피해야 합니다.')],
        lowCoal: [line('uno', '석탄 바닥 보인다. 서둘러라.')],
        noAmmo: [line('koltsov', '포탄이 떨어졌소!')],
        derail: [line('uno', '탈선. 다시 올리려면 오래 걸린다.')],
        bridgeAhead: [line('uno', '다리에 도화선 보인다! 폭약 달고 있다. 전속력으로 다가가 쏴라!')],
        bridgeSaved: [line('koltsov', '공병을 잡았소! 다리는 무사하오.')],
        bridgeBlown: [line('karpushonok', '다리가 지푸라기처럼 부러졌다… 다시 놓으려면 한참이다.')],
        bossAhead: [line('koltsov', '옆 선로에 장교 연대의 장갑열차요!'), line('fortunatov', '유다 같은 놈들! 너희 개 같은 목숨은 열흘도 안 남았다!'), line('koltsov', '답은 포로 하겠소.')],
        bossDown: [line('koltsov', '적 열차가 불타오! 굶주린 자가 배부른 자를 이겼소!')],
        lastLeg: [line('amelin', '포크롭스코예 광산의 급수탑이 보입니다. 조금만 더!')],
    };
    const endings = {
        armor: line('koltsov', '바랴크는 적에게 항복하지 않소. 깃발은 내리지 마시오.'),
        coal: line('uno', '불 꺼졌다. 여기까지.'),
    };
    const supplies = [
        { id: 'armor', label: '장갑판 수리', gain: '장갑 +35', hp: 35 },
        { id: 'ammo', label: '포탄 상자', gain: '포탄 +25', ammo: 25 },
        { id: 'coal', label: '석탄', gain: '석탄 +40', coal: 40 },
    ];
    const acts = ['출발', '철교', '미끼'];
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
        { type: 'station', s: 4400, scene: 'outro', final: true, name: '포크롭스코예' },
    ];
    // 화면이 쓰는 말({0}·{1}에 값이 들어간다).
    const words = {
        fuse: '철교 폭파 {0}초', blocked: '기병이 수리를 막는다', repair: '선로 수리', station: '역 진입',
        ahead: '앞에 {0} {1}m', block: '통나무 장애물', bridge: '끊긴 철교', gap: '끊긴 선로', act: '{0}막 · {1}',
        won: '포크롭스코예 도착', coal: '석탄이 떨어졌다', lost: '열차를 잃었다',
        stats: '시간 {0} · 장갑 {1} · 포탄 {2}', best: '최고 기록 {0} {1}',
    };
    // English (/en/games/armored-train/): the same keys, line for line. Kutasov is dry and calls Amelin "Dima";
    // Amelin is quiet and plain; the sailor's speech is bookish and ornate; Uno's is clipped; Karpushonok's is rough.
    const en = {
        cast: {
            kutasov: { name: 'Kutasov', role: 'division commander' },
            amelin: { name: 'Amelin', role: 'division commissar' },
            koltsov: { name: 'Volodya the sailor', role: 'commander of the Red Varyag' },
            uno: { name: 'Uno Parts', role: 'Estonian soldier' },
            karpushonok: { name: 'Karpushonok', role: 'Belarusian soldier' },
            fortunatov: { name: 'Fortunatov', role: 'White cavalry captain' },
        },
        scenes: {
            intro: [
                line('kutasov', 'The armored train Red Varyag takes the rail bridge and crosses the river. The Whites will think that is our main blow.'),
                line('amelin', 'And the real offensive goes in somewhere else. …Then what happens to the men on the train?'),
                line('kutasov', 'They hold as long as they can. This is war, Dima.'),
                line('amelin', 'Then I am going on that train.'),
                line('koltsov', 'Commissar, inside the train I am master. I have set up a dazzling naval order there.'),
            ],
            station1: [
                line('uno', 'Water stop. We stand only while tank fills.'),
                line('amelin', 'We can load one thing only. Choose.'),
            ],
            after1: [
                line('amelin', 'The snowy forest ends here. There is no cover in the river fields, and the bridge lies beyond the White batteries.'),
            ],
            station2: [
                line('amelin', 'We are across the river. From here it is Kolchak\'s land: steppe and mining villages.'),
                line('uno', 'Last water. Pick one.'),
            ],
            after2: [
                line('koltsov', 'Commissar, why are there no reinforcements? Your Kutasov should have his head torn off for this!'),
                line('amelin', '…The Whites are closing in on us from every side. We push on to Pokrovskoye.'),
            ],
            outro: [
                line('koltsov', 'Now I understand. The reinforcements were never coming. Kutasov, that wolfhound…'),
                line('amelin', 'Do you hear the guns upriver? The division is crossing.'),
                line('koltsov', 'Then we were the key. The key that opened the stiff door to victory.'),
            ],
        },
        barks: {
            start: [line('koltsov', 'Engine room, ahead! Raise the lever. We have just enough coal to get there.')],
            breakAhead: [line('uno', 'Track broken ahead. Slow down early, stop before it.')],
            repairStart: [line('karpushonok', 'Ties down, rails down! Train don\'t budge till we\'re done.')],
            repairBlocked: [line('karpushonok', 'Horsemen on us, we can\'t get down!')],
            nestAhead: [line('koltsov', 'A machine gun in the trench! Press where to shoot and the guns fire there.')],
            cavAhead: [line('amelin', 'Kolchak\'s cavalry! The machine guns take them up close. Scatter them with the guns while they are far.')],
            blockAhead: [line('uno', 'Logs on track. Break with guns, or push slow.')],
            gunAhead: [line('amelin', 'A White battery! When a red mark shows on the track, change speed to get clear.')],
            firstHit: [line('koltsov', 'We are hit! When the armor is gone, so is the Varyag.')],
            lowHp: [line('amelin', 'Little armor left. The next shell must miss.')],
            lowCoal: [line('uno', 'Coal near bottom. Hurry.')],
            noAmmo: [line('koltsov', 'We are out of shells!')],
            derail: [line('uno', 'Derailed. Long work to put back.')],
            bridgeAhead: [line('uno', 'Fuse on bridge! They hang charges. Full speed, get close, shoot!')],
            bridgeSaved: [line('koltsov', 'The sappers are down! The bridge stands.')],
            bridgeBlown: [line('karpushonok', 'Bridge snapped like a straw… a long job to lay it again.')],
            bossAhead: [line('koltsov', 'An armored train of the officer regiment on the next track!'), line('fortunatov', 'Judases! Your dog\'s life has ten days left!'), line('koltsov', 'We shall answer with the guns.')],
            bossDown: [line('koltsov', 'The enemy train is burning! The hungry have beaten the well-fed!')],
            lastLeg: [line('amelin', 'I can see the water tower of the Pokrovskoye mine. A little further!')],
        },
        endings: {
            armor: line('koltsov', 'The Varyag does not surrender to the enemy. Do not strike the flag.'),
            coal: line('uno', 'Fire is out. This far.'),
        },
        acts: ['Departure', 'The Bridge', 'The Decoy'],
        words: {
            fuse: 'Bridge blows in {0}s', blocked: 'Horsemen block the repair', repair: 'Mending the track', station: 'Entering the station',
            ahead: '{0} ahead {1}m', block: 'Log barricade', bridge: 'Broken bridge', gap: 'Broken track', act: 'Act {0} · {1}',
            won: 'Pokrovskoye reached', coal: 'Out of coal', lost: 'The train is lost',
            stats: 'Time {0} · Armor {1} · Shells {2}', best: 'Best {0} {1}',
        },
    };
    const api = { cast, scenes, barks, endings, supplies, acts, level, words, en, length: 4400 };
    // In the page `this` is the window; under require() it is the module's exports.
    root.ArmoredTrainScript = api;
})(this);
