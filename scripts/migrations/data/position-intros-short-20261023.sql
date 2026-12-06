-- Position intros: one or two neutral sentences on what the current is (hover text);
-- the old inclusion notes moved to dev_docs/commulingo-position-terms.md.
BEGIN;
SET LOCAL lock_timeout = '5s';
UPDATE commulingo_person_collections AS c
   SET intro_ko = v.ko, intro_en = v.en, updated_at = NOW()
  FROM (VALUES
    ('marxism-leninism', '레닌 사후 스탈린 시기에 체계화되어 소련과 코민테른, 여러 사회주의 국가의 국가 교의가 된 마르크스주의 해석.', 'The reading of Marxism systematised under Stalin after Lenins death, which became the state doctrine of the Soviet Union, the Comintern and many socialist states.'),
    ('maoism', '마오쩌둥이 중국 혁명의 경험에서 세운 마르크스-레닌주의의 갈래. 농민 혁명과 인민전쟁, 계속혁명론을 내세웠다.', 'The branch of Marxism–Leninism Mao Zedong drew from the Chinese revolution, centred on peasant revolution, peoples war and continuing revolution.'),
    ('marxism', '마르크스와 엥겔스가 세운 사회 이론과, 레닌주의·사회민주주의로 갈라지기 전의 혁명적 마르크스주의 운동.', 'The social theory founded by Marx and Engels, and the revolutionary Marxist movement before it split into Leninism and social democracy.'),
    ('titoism', '1948년 코민포름에서 제명된 유고슬라비아가 노동자 자주관리와 비동맹으로 걸은 독자적 사회주의 노선.', 'The independent socialist line Yugoslavia took after its expulsion from the Cominform in 1948: workers self-management and non-alignment.'),
    ('juche', '김일성이 1955년부터 내세워 조선민주주의인민공화국의 국가 이념이 된 사상.', 'The ideology Kim Il Sung put forward from 1955, which became the state ideology of the Democratic Peoples Republic of Korea.'),
    ('left-opposition', '1917년 이후 레닌의 당과 소비에트 지도부를 왼쪽에서 비판하거나 그에 맞선 흐름. 좌파 사회혁명당, 당내 반대파, 크론시타트 봉기를 아우른다.', 'Currents that criticised or opposed Lenins party and the Soviet leadership from the left after 1917: the Left Socialist Revolutionaries, the oppositions inside the party and the Kronstadt uprising.'),
    ('western-marxist', '1920년대 이후 소련 공식 교의 밖에서 철학·문화 쪽으로 마르크스주의 이론을 새로 쓴 서유럽의 흐름.', 'The Western European current that, from the 1920s, rewrote Marxist theory outside Soviet doctrine, turning to philosophy and culture.'),
    ('trotskyism', '트로츠키가 스탈린에 맞서 내세운 연속혁명론과 관료제 비판을 잇는 국제 공산주의 흐름. 제4인터내셔널로 이어졌다.', 'The international communist current carrying on Trotskys permanent revolution and his critique of bureaucracy against Stalin; it led to the Fourth International.'),
    ('left-communism', '10월 혁명을 지지하면서도 볼셰비키와 코민테른을 왼쪽에서 비판한 공산주의 흐름. 노동자 평의회를 혁명의 기관으로 보았다.', 'Communist currents that backed the October Revolution but criticised the Bolsheviks and the Comintern from the left, seeing workers councils as the organs of revolution.'),
    ('socialist-bloc-reform-leader', '사회주의 국가 안에서 경제 관리나 정치 체제를 고치려 한 개혁 흐름. 프라하의 봄, 페레스트로이카, 중국·베트남의 개혁이 여기에 든다.', 'Reform currents inside socialist states that sought to change economic management or the political system: the Prague Spring, perestroika, and the Chinese and Vietnamese reforms.'),
    ('dissident', '사회주의 국가 안에서 체제를 공개적으로 비판하고 그 때문에 박해받은 사람들의 운동.', 'The movement of people who openly criticised the system inside socialist states and were persecuted for it.'),
    ('eurocommunism', '1970년대 서유럽 공산당들이 소련 모델과 거리를 두고, 의회 민주주의 안에서 사회주의로 가는 길을 내건 노선.', 'The line of Western European communist parties in the 1970s that distanced itself from the Soviet model and sought a road to socialism within parliamentary democracy.'),
    ('new-left', '1956년 이후 공산당과 사회민주당 밖에서 형성되어 1968년에 정점에 이른 좌파 운동. 참여민주주의와 반권위주의를 내세웠다.', 'The left movement formed outside the communist and social-democratic parties after 1956 and peaking in 1968, standing for participatory democracy and anti-authoritarianism.'),
    ('social-democrat', '제2인터내셔널에서 비롯해 선거와 의회, 노동조합을 통해 사회주의나 사회 개혁을 이루려 한 흐름.', 'The current rooted in the Second International that sought socialism or social reform through elections, parliament and trade unions.'),
    ('narodnik', '농민 공동체에서 러시아 사회주의의 길을 찾은 19세기 혁명적 인민주의와, 그 후신인 사회혁명당.', 'Nineteenth-century Russian revolutionary populism, which looked to the peasant commune for Russias road to socialism, and its successor, the Socialist Revolutionary Party.'),
    ('anarchist', '국가 권력 자체를 거부하고 자유로운 연합과 자주관리로 사회를 바꾸려 한 사상과 운동.', 'The thought and movement that rejects state power itself and seeks to transform society through free association and self-management.'),
    ('revolutionary-socialist', '개량이 아니라 혁명으로 자본주의를 넘어서야 한다고 본 사회주의의 흐름.', 'The socialist current holding that capitalism must be overcome by revolution rather than reform.'),
    ('early-socialist', '19세기 전반 생시몽·푸리에·오언 등이 협동과 공동체의 새 질서를 구상한 사회주의. 「공상적」은 엥겔스가 붙인 이름이다.', 'The socialism of Saint-Simon, Fourier, Owen and others in the early nineteenth century, who designed new orders of cooperation and community; "utopian" is Engelss name for it.'),
    ('jacobin', '프랑스 혁명기에 자코뱅 클럽·산악파·공안위원회를 중심으로 공화국 수호와 혁명의 심화를 내건 급진파.', 'The radicals of the French Revolution, centred on the Jacobin Club, the Montagnards and the Committee of Public Safety, who stood for defending the Republic and deepening the revolution.'),
    ('revolutionary-democrat', '19세기 중엽 혁명으로 군주제·신분제·농노제를 무너뜨리고 민주공화국을 세우려 한 흐름. 1848년 혁명의 급진파와 러시아의 혁명적 민주주의자가 여기에 든다.', 'The mid-nineteenth-century current that sought to overthrow monarchy, estate privilege and serfdom by revolution and found democratic republics: the radicals of 1848 and the Russian revolutionary democrats.'),
    ('national-liberation', '식민 지배와 외세의 지배에서 벗어나 독립 국가를 세우려 한 운동. 아이티 혁명에서 20세기 탈식민화까지 이어진다.', 'Movements to throw off colonial and foreign rule and found independent states, from the Haitian Revolution to twentieth-century decolonisation.'),
    ('feminist', '성별에 따른 억압을 문제 삼고 여성의 권리와 성평등을 내세운 사상과 운동.', 'The thought and movement that challenges oppression based on sex and stands for womens rights and equality of the sexes.'),
    ('nationalist', '민족을 정치 공동체의 기초로 보고 그 독립·통합·주권을 내세우는 사상과 운동.', 'The thought and movement that takes the nation as the basis of the political community and stands for its independence, unity and sovereignty.'),
    ('liberal-republican', '개인의 자유와 권리, 대표제와 법의 지배를 내세운 자유주의와, 세습 군주 대신 시민의 주권을 내세운 공화주의.', 'Liberalism, which stands for individual liberty and rights, representation and the rule of law, and republicanism, which puts citizens sovereignty in place of a hereditary monarch.'),
    ('conservative', '기존 질서와 전통의 연속을 중시하는 보수주의와, 기독교 사회윤리에 기대 민주정 안에서 활동한 기독교민주주의.', 'Conservatism, which values the continuity of the existing order and tradition, and Christian democracy, which draws on Christian social ethics within democratic politics.'),
    ('monarchist', '군주제를 지지하고 그 존속이나 복고를 내세운 입장과 운동.', 'The position and movement that supports monarchy and stands for keeping or restoring it.'),
    ('agrarian', '농민과 농촌 공동체를 사회의 기초로 보고 그 이해를 정치의 중심에 둔 이념과 농민정당 운동.', 'The ideology and peasant-party movement that sees peasants and the village community as the basis of society and puts their interests at the centre of politics.'),
    ('counterrevolution', '혁명을 막거나, 혁명이 세운 질서를 뒤집어 이전 질서를 되살리려 한 사상과 세력.', 'The ideas and forces that sought to stop a revolution, or to overturn the order it founded and restore the old one.'),
    ('imperial-white', '러시아 제국의 체제와, 내전기에 볼셰비키와 싸운 백색운동, 그리고 망명지에서 그것을 이은 흐름.', 'The order of the Russian Empire, the White movement that fought the Bolsheviks in the Civil War, and those who carried it on in emigration.'),
    ('fascist', '1919년 무솔리니가 세운 이탈리아 파시즘과, 히틀러의 민족사회주의를 비롯해 이를 따른 극우 운동과 체제.', 'Italian Fascism, founded by Mussolini in 1919, and the far-right movements and regimes that followed it, Hitlers National Socialism among them.')
  ) AS v(id, ko, en)
 WHERE c.id = v.id;
COMMIT;
