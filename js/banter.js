/* ========================================================================
   6.5 動態戰況台詞引擎（BanterEngine）
   - 依角色性格（林陽／陸鋒／練習木樁）與即時戰況自動生成嘲諷／驚訝語句
   - 採用「精選手寫句 + 組合式語法模板 + 動態數值插槽」與三重防重複機制：
     1) Fisher-Yates 洗牌袋（Shuffle Bag）確保同池全部抽完才重洗
     2) 全域近期紀錄（LRU 36 句）與單字詞槽冷卻（避免連用相同開頭／結尾）
     3) Bigram 相似度過濾（避開與最近 8 句過於雷同的變體）
   - 另支援選填 Gemini API Key（僅存於瀏覽器 localStorage）於背景預先補貨
   ======================================================================== */

class BanterEngine {
  constructor() {
    this.enabled = true;
    this.bags = new Map();
    this.recentLines = [];
    this.maxRecent = 36;
    this.recentSlots = new Map();
    this.lastSpokenAt = -99;
    this.lastEventAt = new Map();
    this.current = null; // { text, tone, speaker, charId, timer, maxTimer, priority, isAi }

    // 選填 Gemini 即時 AI 背景補貨（僅存本機 localStorage，不上傳或寫死於程式碼）
    this.storageKey = 'ncu_duel_gemini_key';
    this.apiKey = '';
    try { this.apiKey = localStorage.getItem(this.storageKey) || ''; } catch (_) {}
    this.aiQueue = new Map(); // `${charId}:${event}` -> string[]
    this.aiBusy = false;
    this.lastAiFetch = 0;
    this.aiStatus = this.apiKey ? 'Gemini 已就緒（背景補貨）' : '離線語法引擎';
    this.totalGenerated = 0;

    this._initData();
  }

  _initData() {
    // 優先級與事件冷卻（秒）、氣泡語氣（taunt / surprise / ult / awaken / neutral）
    this.meta = {
      intro:               { prio: 4, cd: 0,   tone: 'taunt',    dur: 2.3 },
      intro_mirror:        { prio: 4, cd: 0,   tone: 'surprise', dur: 2.5 },
      intro_final:         { prio: 4, cd: 0,   tone: 'awaken',   dur: 2.4 },
      taunt_heavy:         { prio: 2, cd: 4.5, tone: 'taunt',    dur: 2.2 },
      taunt_combo:         { prio: 2, cd: 4.2, tone: 'taunt',    dur: 2.2 },
      taunt_blackspark:    { prio: 3, cd: 3.5, tone: 'taunt',    dur: 2.4 },
      taunt_block:         { prio: 1, cd: 5.5, tone: 'taunt',    dur: 1.9 },
      taunt_guardbreak:    { prio: 3, cd: 3.5, tone: 'taunt',    dur: 2.4 },
      taunt_lead:          { prio: 1, cd: 9.0, tone: 'taunt',    dur: 2.2 },
      taunt_spam_proj:     { prio: 2, cd: 6.5, tone: 'taunt',    dur: 2.4 },
      taunt_spam_jump:     { prio: 2, cd: 7.5, tone: 'taunt',    dur: 2.2 },
      taunt_turtle:        { prio: 1, cd: 8.5, tone: 'taunt',    dur: 2.2 },
      idle_taunt:          { prio: 1, cd: 9.0, tone: 'taunt',    dur: 2.1 },
      surprise_combo:      { prio: 2, cd: 4.2, tone: 'surprise', dur: 2.3 },
      surprise_blackspark: { prio: 3, cd: 3.5, tone: 'surprise', dur: 2.4 },
      surprise_heavy:      { prio: 2, cd: 4.8, tone: 'surprise', dur: 2.1 },
      surprise_guardbreak: { prio: 3, cd: 3.5, tone: 'surprise', dur: 2.4 },
      surprise_dodge:      { prio: 2, cd: 4.8, tone: 'surprise', dur: 2.2 },
      clash:               { prio: 2, cd: 5.0, tone: 'surprise', dur: 2.0 },
      surprise_player_ult: { prio: 4, cd: 2.0, tone: 'surprise', dur: 2.1 },
      taunt_cpu_ult:       { prio: 4, cd: 2.0, tone: 'ult',      dur: 2.0 },
      awaken_low:          { prio: 3, cd: 18,  tone: 'awaken',   dur: 2.5 },
      surprise_comeback:   { prio: 3, cd: 12,  tone: 'surprise', dur: 2.4 },
      win_round:           { prio: 4, cd: 0,   tone: 'taunt',    dur: 2.2 },
      lose_round:          { prio: 4, cd: 0,   tone: 'surprise', dur: 2.2 },
      dummy_hit:           { prio: 1, cd: 4.0, tone: 'neutral',  dur: 2.1 }
    };

    // ===== 角色詞槽字典（0: 林陽 / 1: 陸鋒） =====
    this.slots = {
      0: {
        o_smug:   ['哈哈，', '喂喂，', '欸嘿，', '太甜了吧，', '怎麼啦，', '就這？', '抱歉啦，'],
        o_shock:  ['哇靠，', '等等！', '不是吧，', '騙人的吧，', '慢著！', '哪尼！？', '扯爆了，'],
        c_slow:   ['出招比我寫作業還慢', '起手動作大到能泡碗麵', '這前搖我都夠去買杯飲料', '破綻比我期末考卷還多', '反應跟宿舍斷網一樣卡', '速度大概是 O(n²) 等級'],
        c_read:   ['這招我早就看穿了', '套路跟考古題一樣好背', '你按下鍵前我就猜到了', '這劇本我昨晚 Debug 過', '完全在我的預測範圍內'],
        c_block:  ['全擋下來囉', '防禦直接 100% 接住', '跟寫好 try-catch 一樣穩', '這點傷害連護盾都刮不花', '想偷襲？門都沒有'],
        c_spam:   ['你鍵盤只剩 L 鍵嗎', '一直在那邊開 while 迴圈丟波', '別再無限迴圈發射了啦', '遠程連發不累喔', '這波數比期中作業還多'],
        c_jump:   ['你是裝了彈簧還是袋鼠', '別一直跳來跳去很暈欸', '地板很燙是不是', '在空中蓋房子喔', '跳這麼高是想看工程五館屋頂嗎'],
        c_turtle: ['要防禦到天亮嗎', '烏龜流派傳人喔', '一直按 J 手指不會酸嗎', '再縮下去我就要破防囉', '快出來正面對決啦'],
        c_hurt:   ['這一下痛到靈魂出竅', '差點直接看到期末成績', '我血條怎麼少一塊', '這傷害是不是寫錯公式', '哇，腦袋差點當機'],
        c_fast:   ['怎麼突然出現在那裡', '這走位是開外掛吧', '你的 Ping 值是 0 嗎', '剛剛那下也太滑順了吧', '連我眼鏡都差點跟不上'],
        c_dodge:  ['居然給我閃過去了', '好險這招沒中…不對是太會躲', '這瞬移也太騷了吧', '差一像素就打到了欸', '連跳躲掉太狡猾了'],
        c_lead:   ['這場我準備去吃宵夜了', '血量差距有點大喔', '要趕在門禁前結束囉', '順手幫你把難度調低？', '感覺今天手感超燙'],
        e_taunt:  ['！', '，回去再練練吧！', '，醒醒啊！', '，這局我收下了！', '，笑死！', '，別放水喔！'],
        e_shock:  ['！', '，等我喘口氣！', '，你認真了！？', '，這不科學啊！', '，快重新編譯！']
      },
      1: {
        o_smug:   ['可笑，', '太淺了，', '無趣，', '果然，', '不出所料，', '真令人失望，', '哼，'],
        o_shock:  ['什麼…！', '不可能…', '計算失誤？', '慢著，', '這數值…', '居然…', '有趣，'],
        c_slow:   ['動作延遲高達三個世紀', '效率低落到令人髮指', '破綻在半秒前就已暴露', '這種速度只配當背景程序', '你的演算法該重寫了', '連編譯都還沒完成我就到了'],
        c_read:   ['一切皆在運算模型之中', '你的習慣早已被我建檔', '可悲的線性思維', '下一步早在三幀前就已判讀', '毫無變數的進攻'],
        c_block:  ['已被例外處理完整攔截', '毫髮無傷', '防禦演算法零誤差', '這種火力無法穿透核心', '徒勞的系統呼叫'],
        c_spam:   ['無意義的遠程封包洪流', '把 L 鍵當成唯一解了嗎', '這種暴力窮舉只會暴露乏力', '該替你的輸入加上冷卻上限', '單調到像死迴圈的打法'],
        c_jump:   ['毫無章法的空中位移', '想靠滯空拖延敗局嗎', '引力遲早會把你拉回現實', '不斷跳躍只是浪費週期', '在空中並不會讓你更強'],
        c_turtle: ['只會躲在護盾後方嗎', '被動防禦是必敗的策略', '你的防禦條正在倒數', '畏縮只會延長痛苦', '打算把 J 鍵按到壞掉？'],
        c_hurt:   ['這個衝擊超出預期', '防禦參數出現異常偏移', '竟然能打出這種傷害', '看來我低估你的輸出了', '核心系統傳來警告'],
        c_fast:   ['這瞬間的位移速度…', '偵測到非預期的路徑切換', '竟然繞過了我的視線鎖定', '你的操作精度不簡單', '這反應時間超出樣本均值'],
        c_dodge:  ['居然能從死角脫身', '完美避開了判定框', '連這招都能閃過嗎', '預測模型需要重新校準', '閃避時機抓得無懈可擊'],
        c_lead:   ['勝率已收斂至 99%', '差距已經無法逆轉', '該準備進入結算程序了', '這場測試差不多該結束', '結果早已寫在記憶體裡'],
        e_taunt:  ['。', '，僅此而已嗎？', '，退場吧。', '，回去重修。', '，太天真了。', '，放棄吧。'],
        e_shock:  ['！', '…得重新評估了。', '，有點意思。', '…怎麼辦到的？', '！不可大意。']
      },
      2: {
        o_smug:   ['哈哈，', '慢著慢著，', '小子，', '哎呀，', '可惜囉，', '嗯？', '承讓啦，'],
        o_shock:  ['好傢伙！', '哎唷！', '咦？', '不賴嘛！', '妙啊！', '有兩下子，', '差點！'],
        c_slow:   ['出招慢得我都夠喝兩口酒', '這步法連山腳老牛都追得上', '破綻大得能走進一輛馬車', '火候還差了十年呢', '這手速連落葉都劈不斷', '起手太明顯，江湖上可不行'],
        c_read:   ['這路數我閉著眼都接得住', '十年前我在酒館見過這招', '你的招式早寫在眉頭上了', '這點套路騙不過老江湖', '太直白了，換一招試試'],
        c_block:  ['三尺長劍一架就擋下來囉', '連我的白袍都沒沾到灰', '輕輕一架便化於無形', '這點力道剛好替我搔癢', '想碰我衣角？還早得很'],
        c_spam:   ['躲那麼遠一直放暗器算啥本事', '別光在遠處丟招，過來過兩手', '你這遠程連發比江南梅雨還煩', '有種收起暗器正面對劍', '丟個沒完，葫蘆裡的酒都要晃醒了'],
        c_jump:   ['跳得跟山裡猴子一樣快', '輕功花俏，腳底卻沒根', '一直飛來飛去不怕摔下來嗎', '在天上蹦躂可贏不了劍客', '下來走兩步，別老在天上晃'],
        c_turtle: ['縮成那樣要防到日落嗎', '光守不攻，可成不了大俠', '別躲啦，我還沒使出全力呢', '再龜下去我先喝完這壺酒囉', '只會架招，手腕不酸嗎'],
        c_hurt:   ['差點把腰間葫蘆震裂', '這一下力道真夠紮實', '白袍都給你弄皺了', '哎唷，髮帶都差點被掃鬆', '現在的年輕人下手真狠'],
        c_fast:   ['這身法快得像一陣山風', '好俊的輕功，居然繞到那邊', '眼花了吧，你剛才怎麼閃過去的', '這出手速度，我得收起玩心了', '差點連長劍都來不及抬'],
        c_dodge:  ['居然讓你側身躲過這劍', '好巧的閃避，差半寸就削到衣角', '能避開我的青鋒，算你厲害', '這步法有點門道啊', '哈哈，被你滑溜地鑽過去了'],
        c_lead:   ['看來等下該你請我打壺好酒', '這局勝負已分大半囉', '再打下去天黑前我都到不了下個城', '不如就此收手，去前面喝一杯？', '今天手氣與劍氣都正好'],
        e_taunt:  ['！', '，回去再練幾年吧！', '，乾杯！', '，哈哈哈哈！', '，莫急莫急！', '，還得磨練啊！'],
        e_shock:  ['！', '，痛快痛快！', '，讓我再接一招！', '，這下有趣了！', '，好身手！']
      },
      3: {
        o_smug:   ['呵呵，', '嗯…', '別緊張，', '真可惜，', '聽見了嗎，', '噓，', '乖乖待著，'],
        o_shock:  ['喔？', '竟然…', '有點意思，', '慢著，', '這陽氣…', '嗯！？', '好久沒見，'],
        c_slow:   ['你的動作比百年老鬼還遲鈍', '連剛收的小鬼都比你快', '這前搖我都夠畫三張鎮魂符', '生魂雖旺，身手卻太慢了', '還沒出手我就看見你的影子了', '慢得像在走黃泉路'],
        c_read:   ['背後的小鬼早就告訴我了', '你的氣息早就出賣了你', '這招在我的百鬼圖鑑裡見過', '魂魄一晃，我就知道你要出招', '太容易看穿的執念'],
        c_block:  ['陰氣護體，碰不到我', '被符咒輕輕彈開了', '這點陽氣連鬼火都吹不熄', '小鬼替我擋下來囉', '想近身？先問問我的符咒'],
        c_spam:   ['一直丟遠程，是在怕靠近我嗎', '別亂丟了，嚇到我身邊的小傢伙', '再丟下去符咒都要燒焦了', '遠遠出手可驅不散百鬼', '你的氣息快透支囉'],
        c_jump:   ['一直往天上跳，是怕踩到陰影嗎', '跳得再高，影子還是歸我管', '別亂蹦了，燈籠都晃暈了', '上面可沒有比較安全', '下來吧，牠們在下面等你'],
        c_turtle: ['躲在護盾裡能安心嗎', '只會防禦的話，怨靈會越聚越多喔', '一直縮著可不好看', '再防下去我就要貼符封你了', '放心，牠們只是想打招呼'],
        c_hurt:   ['這陽氣真燙人…', '嘖，差點震散我的念珠', '小鬼們都被嚇退半步了', '好霸道的生魂力道', '符咒差點被你打飛'],
        c_fast:   ['連鬼影都差點沒跟上你', '這身法…比遊魂還飄忽', '竟然瞬間繞到我的死角', '你該不會也有陰陽眼吧', '這速度讓人背脊發涼呢'],
        c_dodge:  ['居然躲開了怨靈的視線', '好巧的閃避，差一點就纏上你了', '連這道符都能避開嗎', '挺滑溜的生魂啊', '可惜，差半寸就能收編了'],
        c_lead:   ['你的氣息已經越來越弱了', '今晚的百鬼圖鑑看來要添一頁', '這場切磋差不多該收魂了', '再撐下去可會看到不該看的喔', '牠們都在替我拍手呢'],
        e_taunt:  ['。', '…別回頭看喔。', '，乖乖受縛吧。', '，呵呵。', '，天快黑了。', '，該安息了。'],
        e_shock:  ['！', '…真有意思。', '，看來得認真搖鈴了。', '…不可小覷。', '！讓人興奮起來了。']
      },
      4: {
        o_smug:   ['阿彌陀佛，', '施主，', '善哉善哉，', '貧僧失禮了，', '切莫動怒，', '緣起緣滅，', '看來施主'],
        o_shock:  ['阿彌陀佛！', '善哉！', '好俊的功夫，', '嗯？施主', '不可思議，', '哎呀，', '真是大開眼界，'],
        c_slow:   ['出招略顯焦躁，心未靜則步遲', '破綻如鏡花水月，一覽無遺', '這起手貧僧都夠唸完半卷心經', '執念太重，反而拖慢了身法', '施主不妨先深呼吸再出手', '凡事講求心定，急則生亂'],
        c_read:   ['因果早定，這一招貧僧已先一步看穿', '心如明鏡，豈能不映出施主的招式', '此招火氣太盛，容易落入下風', '施主的氣息早已透露了去向', '萬法皆空，唯獨這破綻太實'],
        c_block:  ['金剛護體，不動如山', '施主這拳已化作一陣清風', '此招傷不得貧僧的袈裟', '心定則盾穩，毫髮無傷', '這點塵緣，輕輕擋下便是'],
        c_spam:   ['遠處連發氣波，可度化不了貧僧', '一直出手不近身，施主是在考驗貧僧耐性嗎', '佛門講求節制，莫再狂丟遠程啦', '再這麼發射，連功德箱都要震歪了', '遠程雖妙，終究難破佛心'],
        c_jump:   ['施主頻頻飛躍，莫非急著修成飛升', '跳得再高，終究還是要腳踏實地', '心浮氣躁，才會一直在空中打轉', '空中雖涼快，卻參不透禪機', '下來吧，蓮臺就在腳下'],
        c_turtle: ['一直固守防禦，難道是在打坐參禪', '只守不攻，可解不開這段因果', '護盾雖厚，終究難敵如來金剛掌', '施主別躲了，與貧僧正面過兩招', '放下執念，也順便放下格檔鍵吧'],
        c_hurt:   ['這一擊竟震得貧僧佛珠嗡嗡作響', '好霸道的掌勁，差點破了金鐘罩', '施主下手真是不留情面啊', '袈裟都微微焦黑了，厲害', '看來貧僧的修行還未到家'],
        c_fast:   ['這身法快若閃電，連禪眼都險些看花', '竟於剎那間繞至身側，好深厚的根基', '施主莫非身懷縮地成寸的神通', '這速度，貧僧得收起慈悲心認真接招了', '來去無蹤，真乃當世奇才'],
        c_dodge:  ['竟然巧妙避開了金剛掌波', '好圓融的閃避，差半寸便結下善緣', '施主身輕如燕，貧僧佩服', '這一步轉折，頗有禪意', '可惜，差點就能替施主醍醐灌頂'],
        c_lead:   ['勝敗乃身外之物，但這局貧僧略佔上風', '施主氣息已亂，不如就此化干戈為玉帛', '看來今日佛法與貧僧更有緣', '再打下去恐傷和氣，施主三思', '因果循環，這場切磋將近尾聲'],
        e_taunt:  ['。', '，阿彌陀佛。', '，善哉善哉。', '，施主回頭是岸。', '，且靜心體悟。', '，得罪了。'],
        e_shock:  ['！', '，貧僧佩服！', '，善哉善哉！', '，施主果然不凡！', '！好修為！']
      }
    };

    // ===== 精選手寫句 + 模板 =====
    this.bank = {
      0: {
        intro: {
          lines: [
            '工程五館前開打，這才是資工日常！',
            '先打完這局，等一下再去趕作業！',
            '來吧，讓你見識一下爆肝人的手速！',
            '我咖啡剛喝完，現在 FPS 全開喔！',
            '別留手啊，輸的請去松苑買飲料！'
          ],
          tpls: ['{o_smug}今天手感剛好，{c_read}{e_taunt}']
        },
        intro_mirror: {
          lines: [
            '欸？！怎麼多了一個我？誰按到 fork() 了！',
            '這配色不錯喔，但我才是正版林陽！',
            '完了，連自己都要跟自己搶作業嗎！',
            '複製貼上連眼鏡都抄，太犯規了吧！',
            '雙倍爆肝！看看誰先 Stack Overflow！'
          ],
          tpls: ['{o_shock}居然有兩個{me}，這什麼記憶體洩漏{e_shock}']
        },
        intro_final: {
          lines: [
            '決勝局！這把輸了就真的要重修了！',
            '最後一回合，全力燃燒最後一點肝！',
            '1 比 1 了，誰也別想輕鬆走出 E6！',
            '來個最帥的結尾吧，{player}！'
          ],
          tpls: ['{o_smug}最後一局，不會再讓著你了{e_taunt}']
        },
        taunt_heavy: {
          lines: [
            '砰！這拳直接幫你按重新啟動！',
            '地板裂開了，記得自己賠給系辦喔！',
            '怎麼飛這麼遠，要順便去操場嗎！',
            '吃我一記物理 Debug！'
          ],
          tpls: ['{o_smug}{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_combo: {
          lines: [
            '連段接超順，這手感直接起飛！',
            '{combo} 連擊！這就是 AC 的快感！',
            '嘿嘿，這套連段我昨天練到三點！',
            '根本停不下來，再多吃幾拳！'
          ],
          tpls: ['{o_smug}{combo} 連擊輕鬆到手，{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_blackspark: {
          lines: [
            '黑閃爆發！這幀數抓得連我都感動！',
            '哇哈哈！暴擊直接拉滿！',
            '這一下夠寫進精華剪輯了吧！',
            '黑閃！直接把你打到懷疑人生！'
          ],
          tpls: ['{o_smug}黑閃命中，{c_slow}{e_taunt}']
        },
        taunt_block: {
          lines: [
            '叮！格檔成功，謝謝送能量！',
            '這招太好擋了吧！',
            '早知道你要揮這拳了！'
          ],
          tpls: ['{o_smug}{c_block}{e_taunt}', '{o_smug}{c_read}，{c_block}{e_taunt}']
        },
        taunt_guardbreak: {
          lines: [
            '破防啦！你的防火牆裂開囉！',
            '咔嚓！護盾 404 Not Found！',
            '我就說一直按 J 會爆掉嘛！'
          ],
          tpls: ['{o_smug}防禦破洞啦，{c_turtle}{e_taunt}']
        },
        taunt_lead: {
          lines: [
            '領先這麼多，我都想先去排宵夜了！',
            '喂，你的血條快跟我的錢包一樣薄囉！',
            '再不反擊，等下直接 2 比 0 收工！'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        taunt_spam_proj: {
          lines: [
            '連丟 {spam} 發！你是把這當彈幕遊戲玩喔！',
            '拜託按一下 K 鍵，別只會遠遠丟波！',
            '你的 L 鍵是不是卡住了，要借鍵盤嗎！'
          ],
          tpls: ['{o_smug}{c_spam}{e_taunt}']
        },
        taunt_spam_jump: {
          lines: [
            '飛來飛去的，你其實是瑪利歐對吧！',
            '下來打啦，我脖子抬得好酸！'
          ],
          tpls: ['{o_smug}{c_jump}{e_taunt}']
        },
        taunt_turtle: {
          lines: [
            '龜在裡面不會贏喔，快出來！',
            '你這防禦姿勢可以去當系館警衛了！'
          ],
          tpls: ['{o_smug}{c_turtle}{e_taunt}']
        },
        idle_taunt: {
          lines: [
            '欸，你掛機了嗎？還是去接外送？',
            '發呆中？那我先主動上囉！',
            '再不動我要以為你斷線了喔！'
          ],
          tpls: ['{o_smug}怎麼不出手，{c_slow}{e_taunt}']
        },
        surprise_combo: {
          lines: [
            '喂！讓我落地喘口氣好不好！',
            '居然被你連到 {combo} 下…太狠了吧！',
            '快按 Ctrl+Z 復原我剛剛那段血！',
            '我眼鏡差點被你打飛！'
          ],
          tpls: ['{o_shock}{combo} 連擊！？{c_hurt}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        surprise_blackspark: {
          lines: [
            '嗚哇！這黑閃閃到我眼睛都花了！',
            '剛才那一下是認真想把我打回宿舍嗎！',
            '黑閃居然被你抓到時機！'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_heavy: {
          lines: [
            '好痛！這擊退力道太誇張了吧！',
            '咳咳…地板好硬…',
            '誰幫我叫個救援，這拳超重！'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_guardbreak: {
          lines: [
            '慘了！我的防禦條直接炸掉！',
            '不妙不妙，防火牆被攻破了！',
            '完蛋，現在完全動不了！'
          ],
          tpls: ['{o_shock}居然破防了，{c_hurt}{e_shock}']
        },
        surprise_dodge: {
          lines: [
            '咦？人呢？！怎麼瞬間跑到那邊！',
            '好帥的閃避…不對，站住別跑！',
            '哇，剛剛那波竟然被你穿過去了！'
          ],
          tpls: ['{o_shock}{c_dodge}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        clash: {
          lines: [
            '哇！兩邊能量直接對撞抵銷！',
            '好燙！剛剛那下差點把螢幕炸了！',
            '拼波平手！再來一發啊！'
          ],
          tpls: ['{o_shock}居然剛好撞在一起{e_shock}']
        },
        surprise_player_ult: {
          lines: [
            '等等！你什麼時候存滿 100% 的！？',
            '喂喂喂！這大招特效也太兇了吧！',
            '不妙！快按住格檔…來得及嗎！？',
            '救命啊！程式碼全砸過來了！'
          ],
          tpls: ['{o_shock}直接開大招，{c_hurt}{e_shock}']
        },
        taunt_cpu_ult: {
          lines: [
            '接招吧！把你塞進無限遞迴裡！',
            '能量全滿！準備迎接 Stack Overflow！',
            '這一發，把整個工程五館都點亮！'
          ],
          tpls: ['{o_smug}讓你看看滿等奧義的威力！']
        },
        awaken_low: {
          lines: [
            '剩下這點血…反而超興奮的啦！',
            '殘血才是資工人的主場！超頻啟動！',
            '死線前五分鐘的潛力，現在爆發！',
            '別以為贏定了，現在才剛開始！'
          ],
          tpls: ['{o_shock}逼出我的極限了，{c_hurt}{e_shock}']
        },
        surprise_comeback: {
          lines: [
            '欸？！我剛剛不是還大幅領先嗎！？',
            '這血量怎麼一下就被你追過去了！',
            '不講武德啊，居然搞殘血逆轉！'
          ],
          tpls: ['{o_shock}被逆轉了！？{c_fast}{e_shock}']
        },
        win_round: {
          lines: [
            '耶！順利 AC，完美收工！',
            '這回合我拿下了，手速還不錯吧！',
            '推一下眼鏡——搞定！',
            '耶嘿！距離請客飲料又近一步！'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        lose_round: {
          lines: [
            '可惡…這局當作熱身！',
            '竟然輸了…下一把一定翻盤！',
            'Compile Error…我需要重整一下狀態！',
            '好強！不過我不會就這樣認輸的！'
          ],
          tpls: ['{o_shock}這次算你贏，{c_fast}{e_shock}']
        }
      },
      1: {
        intro: {
          lines: [
            '讓我測測你的系統有多脆弱。',
            '三分鐘內結束這場對戰，別浪費時間。',
            '在核心面前，所有破綻都無所遁形。',
            '準備好接受效能評測了嗎？',
            '你的每一個操作，我都會徹底解析。'
          ],
          tpls: ['{o_smug}{c_read}{e_taunt}']
        },
        intro_mirror: {
          lines: [
            '未授權的複製進程？立刻回收。',
            '就算外觀相同，核心精度也天差地遠。',
            '鏡像實例…正好驗證哪邊才是最優解。',
            '連領帶都複製得如此粗糙。',
            '只允許一個{me}留在這座場上。'
          ],
          tpls: ['{o_shock}偵測到重複的{me}實例{e_shock}']
        },
        intro_final: {
          lines: [
            '最終回合。不再保留任何算力。',
            '能把我逼到這一步，值得嘉獎。',
            '勝負在此一舉，全力放馬過來。',
            '接下來每一幀都將決定結果。'
          ],
          tpls: ['{o_smug}最後一次測試，{c_read}{e_taunt}']
        },
        taunt_heavy: {
          lines: [
            '直接將你強制退回原點。',
            '沉重嗎？這就是精準打擊的代價。',
            '姿態全崩了，真難看。',
            '這一下足夠寫入錯誤日誌。'
          ],
          tpls: ['{o_smug}{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_combo: {
          lines: [
            '{combo} 連擊。完全無法反制的演算法。',
            '像拆解雜亂程式碼一樣輕鬆。',
            '這套輸出曲線真是賞心悅目。',
            '你的受擊硬直，我算得一清二楚。'
          ],
          tpls: ['{o_smug}{combo} 段連擊，{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_blackspark: {
          lines: [
            '零誤差黑閃。這就是絕對精度。',
            '正中關鍵節點，毫無懸念。',
            '你的防禦根本來不及響應。'
          ],
          tpls: ['{o_smug}完美黑閃，{c_slow}{e_taunt}']
        },
        taunt_block: {
          lines: [
            '早已攔截。',
            '這種程度的攻擊，無效。',
            '再來多少次結果都一樣。'
          ],
          tpls: ['{o_smug}{c_block}{e_taunt}', '{o_smug}{c_read}，{c_block}{e_taunt}']
        },
        taunt_guardbreak: {
          lines: [
            '護盾瓦解。權限已被我接管。',
            '你的防禦層比想像中脆弱。',
            '破防完成，現在沒有退路了。'
          ],
          tpls: ['{o_smug}權限突破，{c_turtle}{e_taunt}']
        },
        taunt_lead: {
          lines: [
            '差距已擴大至無可挽回。',
            '你的勝率數字快變成零了。',
            '還要繼續這場徒勞的運算嗎？'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        taunt_spam_proj: {
          lines: [
            '連續 {spam} 次遠程投射…缺乏近戰的勇氣？',
            '重複送出同樣的指令，不會改變結果。',
            '這種遠程洗版，只會讓我更快讀懂你。'
          ],
          tpls: ['{o_smug}{c_spam}{e_taunt}']
        },
        taunt_spam_jump: {
          lines: [
            '頻繁跳躍，落點反而更好預測。',
            '你的滯空軌跡早已被鎖定。'
          ],
          tpls: ['{o_smug}{c_jump}{e_taunt}']
        },
        taunt_turtle: {
          lines: [
            '龜縮在護盾裡能守住多久？',
            '只守不攻，早晚會溢位崩潰。'
          ],
          tpls: ['{o_smug}{c_turtle}{e_taunt}']
        },
        idle_taunt: {
          lines: [
            '無回應超時？那由我主動接管節奏。',
            '猶豫就會敗北，{player}。',
            '停滯不前是最大的破綻。'
          ],
          tpls: ['{o_smug}毫無動作，{c_slow}{e_taunt}']
        },
        surprise_combo: {
          lines: [
            '居然被壓制到 {combo} 連擊…！',
            '嘖…這套連段竟無縫銜接。',
            '中斷失敗…你到底練了多久？',
            '領帶都亂了…不可饒恕。'
          ],
          tpls: ['{o_shock}{combo} 連擊…{c_hurt}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        surprise_blackspark: {
          lines: [
            '黑閃…！？居然被你抓到這 0.01 秒！',
            '唔！視線出現短暫雜訊…',
            '不可能…這記反擊竟然是黑閃！'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_heavy: {
          lines: [
            '唔…力道比資料顯示的更沉。',
            '重心被硬生生打亂了…',
            '大意了，這記重擊不輕。'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_guardbreak: {
          lines: [
            '什麼！我的護盾竟然…！',
            '防禦核心過載…這怎麼可能！',
            '糟糕，陷入僵直狀態了！'
          ],
          tpls: ['{o_shock}護盾竟然破裂，{c_hurt}{e_shock}']
        },
        surprise_dodge: {
          lines: [
            '視線丟失！？居然繞到這個位置…',
            '竟然在碰撞前最後一刻閃開了！',
            '空間跳躍的時機…非常精準。'
          ],
          tpls: ['{o_shock}{c_dodge}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        clash: {
          lines: [
            '竟然正面抵銷了我的空間斬！',
            '能量完全對等…有點能耐。',
            '兩道波動互相湮滅了嗎。'
          ],
          tpls: ['{o_shock}出力居然不相上下{e_shock}']
        },
        surprise_player_ult: {
          lines: [
            '警告！前方偵測到高能量異常！',
            '這個領域展開…居然如此龐大！？',
            '居然讓你蓄滿了能量…失算了！',
            '核心護盾全開！準備承受衝擊！'
          ],
          tpls: ['{o_shock}直接發動奧義，{c_hurt}{e_shock}']
        },
        taunt_cpu_ult: {
          lines: [
            '權限提升完成。準備強制抹除。',
            '進入核心領域，宣告終結。',
            '這一切，就由雙刃徹底清算。'
          ],
          tpls: ['{o_smug}見識真正的終端奧義吧。']
        },
        awaken_low: {
          lines: [
            '解除效能限制器。現在開始認真了。',
            '能把我逼到 30% 以下，你值得尊敬。',
            '核心超頻啟動，別想輕鬆收尾。',
            '有意思…好久沒體會過這種危機感。'
          ],
          tpls: ['{o_shock}既然如此，全面超頻{e_shock}']
        },
        surprise_comeback: {
          lines: [
            '優勢居然被瞬間抹平了…！',
            '這場逆轉完全不在預測曲線內！',
            '唔…居然讓你從劣勢反超回來！'
          ],
          tpls: ['{o_shock}局面被逆轉了…{c_fast}{e_shock}']
        },
        win_round: {
          lines: [
            'Process exited with code 0。',
            '毫無懸念的勝利。',
            '推演結束，你的敗北早已註定。',
            '水準不錯，但還不足以撼動核心。'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        lose_round: {
          lines: [
            '……這局我承認，是你贏了。',
            '超出預期的強大…下一局我會修正。',
            '竟然敗給了這套變數…有趣。',
            '紀錄已寫入，下次不會再犯同樣的錯。'
          ],
          tpls: ['{o_shock}敗北了嗎…{c_fast}{e_shock}']
        }
      },
      2: {
        intro: {
          lines: [
            '路過這座叫工程五館的山門，借場地練練劍！',
            '先喝口酒潤潤喉，再陪你過上幾招！',
            '我叫阿明，這口三尺長劍還請多多指教！',
            '一襲白袍一壺酒，今日便以長劍會英雄！',
            '這地方風景不錯，輸的請我去打一斤好酒！'
          ],
          tpls: ['{o_smug}久違地動動筋骨，{c_read}{e_taunt}']
        },
        intro_mirror: {
          lines: [
            '咦？我還沒喝醉，怎麼眼前多了一個自己！',
            '這身白袍跟劍勢學得挺像，葫蘆裡裝啥酒？',
            '江湖上竟有人冒充阿明，看劍！',
            '好啊，今天就來試試自己跟自己對劍！',
            '莫非這就是你們說的…什麼分身之術？'
          ],
          tpls: ['{o_shock}居然有兩個{me}，這壺酒勁真大{e_shock}']
        },
        intro_final: {
          lines: [
            '最後一局！這口酒我先留著，贏了再喝！',
            '痛快！把壓箱底的本事都使出來吧！',
            '橫劍當胸——這一回合，我可要動真格了！',
            '江湖兒女不留遺憾，來吧，{player}！'
          ],
          tpls: ['{o_smug}決勝一劍，{c_read}{e_taunt}']
        },
        taunt_heavy: {
          lines: [
            '這一劍雖輕巧，力道可一點都不輕喔！',
            '咚！這一記剛好敲醒你的劍心！',
            '小心點，飛太遠等下走回來很累的！',
            '哈哈，連我的酒都沒撒出一滴！'
          ],
          tpls: ['{o_smug}{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_combo: {
          lines: [
            '{combo} 劍連環！行雲流水般順手！',
            '行雲流水，這才叫遊俠劍法！',
            '哈哈，我這口長劍還算利索吧！',
            '還沒完呢，再接我這幾下！'
          ],
          tpls: ['{o_smug}{combo} 連擊到手，{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_blackspark: {
          lines: [
            '叮！正中劍脊，這一擊夠響亮！',
            '哈哈，這叫破綻百出，一劍定音！',
            '好脆的一聲！值得滿飲三大口！',
            '這道劍鋒劈出的火花，夠亮眼吧！'
          ],
          tpls: ['{o_smug}一劍破空，{c_slow}{e_taunt}']
        },
        taunt_block: {
          lines: [
            '橫劍一擋，穩如泰山！',
            '沒打中喔，差點拂動我的衣袖！',
            '這招太直了，劍背輕輕一撥就偏啦！'
          ],
          tpls: ['{o_smug}{c_block}{e_taunt}', '{o_smug}{c_read}，{c_block}{e_taunt}']
        },
        taunt_guardbreak: {
          lines: [
            '架勢散啦！破防！',
            '哈哈，再硬的盾也擋不住劍尖連點！',
            '空門大開，承讓囉！'
          ],
          tpls: ['{o_smug}架不住了吧，{c_turtle}{e_taunt}']
        },
        taunt_lead: {
          lines: [
            '我這還只使了三成功力呢，快追上來！',
            '再這樣下去，我都要找棵樹歇涼喝茶了！',
            '小子，氣息亂了，先深呼吸一口吧！'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        taunt_spam_proj: {
          lines: [
            '連丟 {spam} 發暗器，你當這兒是下雨呢？',
            '別只會遠遠放招，過來與我過上兩劍！',
            '好險我身法快，不然白袍都給你薰黑了！'
          ],
          tpls: ['{o_smug}{c_spam}{e_taunt}']
        },
        taunt_spam_jump: {
          lines: [
            '飛上飛下的，你輕功師承哪座山頭？',
            '下來踩穩土地吧，空中可借不到力！'
          ],
          tpls: ['{o_smug}{c_jump}{e_taunt}']
        },
        taunt_turtle: {
          lines: [
            '縮著不打，我葫蘆裡的酒可要涼了！',
            '只守不攻，這可不像年輕人的作風啊！'
          ],
          tpls: ['{o_smug}{c_turtle}{e_taunt}']
        },
        idle_taunt: {
          lines: [
            '怎麼發呆了？在看我這身白袍嗎？',
            '不動的話，我可先喝一口再出手囉！',
            '再站著，晚風都要把衣袍吹涼了！'
          ],
          tpls: ['{o_smug}怎麼不出招，{c_slow}{e_taunt}']
        },
        surprise_combo: {
          lines: [
            '哎唷！連劈 {combo} 下，不給老人家喘氣啊！',
            '白袍都被扯亂了！你這套連招真猛！',
            '好傢伙，差點被你一口氣打下擂台！',
            '快停手，我腰間的酒要全灑出來了！'
          ],
          tpls: ['{o_shock}{combo} 連擊！？{c_hurt}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        surprise_blackspark: {
          lines: [
            '唔哇！這一下劈得我虎口發麻！',
            '好精準的反擊，連我都被震退了！',
            '這道黑雷似的力道…現在的學堂都教這麼狠嗎！'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_heavy: {
          lines: [
            '好重的手勁！拍拍白袍上的灰…',
            '咳咳，這柏油地比青石板還硬啊！',
            '哎唷喂，差點摔個四腳朝天！'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_guardbreak: {
          lines: [
            '糟糕，長劍差點脫手！',
            '架不住了！好霸道的力道！',
            '哎呀，空門露出來了！'
          ],
          tpls: ['{o_shock}居然震開我的長劍，{c_hurt}{e_shock}']
        },
        surprise_dodge: {
          lines: [
            '咦？人怎麼一下就不見了！好快的身法！',
            '哈哈，居然從我的劍氣底下溜過去！',
            '妙啊！這縮地成寸的功夫不錯！'
          ],
          tpls: ['{o_shock}{c_dodge}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        clash: {
          lines: [
            '錚！你的招式居然接下了我的劍氣！',
            '哈哈，劍氣對撞，好久沒這麼痛快！',
            '兩邊抵銷！再來對上一招！'
          ],
          tpls: ['{o_shock}居然正面擋開劍氣{e_shock}']
        },
        surprise_player_ult: {
          lines: [
            '喔喔！這滿天亮晶晶的玩意兒是啥大招！？',
            '好大的陣仗！這座學堂果然臥虎藏龍！',
            '不妙！長衫都要被吹飛了，硬撐過去！',
            '哇啊，這堆奇怪的符號全砸過來了！'
          ],
          tpls: ['{o_shock}使出絕學了，{c_hurt}{e_shock}']
        },
        taunt_cpu_ult: {
          lines: [
            '看好了！這才叫——萬劍歸宗！',
            '一劍引萬劍，請君賜教！',
            '酒過三巡，萬劍齊發！'
          ],
          tpls: ['{o_smug}接下我這招萬劍歸宗吧！']
        },
        awaken_low: {
          lines: [
            '好久沒人把我逼到這步田地了，痛快！',
            '飲盡最後一口酒——現在換我認真出劍！',
            '別看我血少，劍客絕境才最鋒利！',
            '正合我意！這下才配叫一場好架！'
          ],
          tpls: ['{o_shock}逼出我真本事了，{c_hurt}{e_shock}']
        },
        surprise_comeback: {
          lines: [
            '咦？剛剛不是我占上風嗎，怎麼被追過了！',
            '真是大意不得，轉眼就被你反超！',
            '哈哈，後生可畏，竟能絕地翻盤！'
          ],
          tpls: ['{o_shock}被逆轉了！？{c_fast}{e_shock}']
        },
        win_round: {
          lines: [
            '承讓承讓！走，陪我去喝兩杯？',
            '哈哈，劍鋒所指，勝負已分！',
            '拂去白袍塵土，長劍歸鞘——收工！',
            '打得真舒坦，下次路過再來找你切磋！'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        lose_round: {
          lines: [
            '哈哈，輸得心服口服！這壺酒歸你了！',
            '沒想到學堂裡也藏著這等高手！',
            '行啊，下一局我可不讓你了！',
            '痛快！好久沒輸得這麼過癮了！'
          ],
          tpls: ['{o_shock}這局算你厲害，{c_fast}{e_shock}']
        }
      },
      3: {
        intro: {
          lines: [
            '工程五館的陰氣挺舒服的…我的小鬼們很喜歡這裡。',
            '我叫陳童，是一名御鬼師。別怕，牠們只咬壞人。',
            '你的生魂好旺，真讓人想收進百鬼圖鑑呢。',
            '天色暗下來了，正好陪你練練手。',
            '噓——你聽見牠們在笑你了嗎？'
          ],
          tpls: ['{o_smug}{c_read}{e_taunt}']
        },
        intro_mirror: {
          lines: [
            '哦？是哪隻不長眼的畫皮鬼，敢扮成我的樣子？',
            '連念珠和符咒都仿得挺像…讓我收了你吧。',
            '同時有兩個{me}，這場地要擠不下鬼了。',
            '呵呵，看看誰召喚的百鬼更聽話。'
          ],
          tpls: ['{o_shock}居然有兩個{me}，有趣的幻術{e_shock}']
        },
        intro_final: {
          lines: [
            '最後一局。這次我會把所有符咒都解開。',
            '能走到決勝局，你的生魂確實與眾不同。',
            '夜深了，該讓百鬼一起出來透透氣了。',
            '全力放馬過來吧，{player}。'
          ],
          tpls: ['{o_smug}最終回合，{c_read}{e_taunt}']
        },
        taunt_heavy: {
          lines: [
            '鬼爪的滋味如何？是不是涼到骨子裡？',
            '魂魄差點被拍出體外囉，快接好。',
            '別摔太重，這地板可是很冷的。',
            '呵呵，這一下夠你做三天惡夢了。'
          ],
          tpls: ['{o_smug}{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_combo: {
          lines: [
            '{combo} 連擊。小鬼們配合得真默契。',
            '被鬼影纏上了，可沒那麼容易脫身。',
            '別掙扎了，這套鎮魂連招才剛開始。',
            '聽見符咒燃燒的聲音了嗎？'
          ],
          tpls: ['{o_smug}{combo} 連擊，{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_blackspark: {
          lines: [
            '黑閃與鬼火交織…真是絕美的畫面。',
            '正中命魂，這一擊痛吧？',
            '呵呵，連靈魂都在顫抖呢。'
          ],
          tpls: ['{o_smug}命魂命中，{c_slow}{e_taunt}']
        },
        taunt_block: {
          lines: [
            '符咒替我擋下了。',
            '碰不到我的，我身前可是站著好幾位呢。',
            '這點力道，連陰風都劃不開。'
          ],
          tpls: ['{o_smug}{c_block}{e_taunt}']
        },
        taunt_guardbreak: {
          lines: [
            '護盾碎了。這下沒有東西能護住你的魂魄了。',
            '破防完成，小鬼們——上吧。',
            '龜縮的結界，對御鬼師可不管用。'
          ],
          tpls: ['{o_smug}結界裂開了，{c_turtle}{e_taunt}']
        },
        taunt_lead: {
          lines: [
            '你的印堂發黑喔，要不要先認輸？',
            '血量差距太大了，再打下去會傷到元氣的。',
            '放心，贏了之後我只借你一道影子。'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        taunt_spam_proj: {
          lines: [
            '連丟 {spam} 發…你真的這麼怕靠近我嗎？',
            '別亂丟東西了，燈籠差點被你砸熄。'
          ],
          tpls: ['{o_smug}{c_spam}{e_taunt}']
        },
        taunt_spam_jump: {
          lines: [
            '一直在空中晃，是怕地板伸出手抓你嗎？',
            '跳再高也甩不掉背後的鬼火喔。'
          ],
          tpls: ['{o_smug}{c_jump}{e_taunt}']
        },
        taunt_turtle: {
          lines: [
            '一直按著格檔，是在默念心經嗎？',
            '別躲了，出來看看我的新收藏。'
          ],
          tpls: ['{o_smug}{c_turtle}{e_taunt}']
        },
        idle_taunt: {
          lines: [
            '怎麼不動了？是被鬼壓床了嗎？',
            '再發呆的話，我就要替你貼上定身符囉。'
          ],
          tpls: ['{o_smug}怎麼不出手，{c_slow}{e_taunt}']
        },
        surprise_combo: {
          lines: [
            '唔…居然被連到 {combo} 下，陽氣好重！',
            '我的羽織都被扯亂了…你下手真不客氣。',
            '小鬼們！別發呆，快拉我一把！'
          ],
          tpls: ['{o_shock}{combo} 連擊…{c_hurt}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        surprise_blackspark: {
          lines: [
            '這道黑閃…差點把我跟鬼魂一起震飛！',
            '唔，念珠都在發燙了！'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_heavy: {
          lines: [
            '咳…這一下真重，符咒散落一地了。',
            '好燙的拳勁…你是天生的驅魔體質嗎？'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_guardbreak: {
          lines: [
            '什麼！連鎮魂結界都被你震碎了！',
            '糟糕，陰氣一時聚不起來…'
          ],
          tpls: ['{o_shock}居然破防了，{c_hurt}{e_shock}']
        },
        surprise_dodge: {
          lines: [
            '咦？居然從怨靈群裡溜過去了！',
            '好快的身法，連鬼火都沒捕捉到你。'
          ],
          tpls: ['{o_shock}{c_dodge}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        clash: {
          lines: [
            '怨靈居然被你正面抵銷了…有點本事。',
            '陰陽對撞的火花，真刺眼呢。'
          ],
          tpls: ['{o_shock}居然接下了怨靈彈{e_shock}']
        },
        surprise_player_ult: {
          lines: [
            '喔？這股氣勢…連我的小鬼們都安靜下來了！',
            '好耀眼的光芒，快張開陰氣結界！',
            '真是不得了的絕學，我可要接好了！'
          ],
          tpls: ['{o_shock}居然開大招了，{c_hurt}{e_shock}']
        },
        taunt_cpu_ult: {
          lines: [
            '血月升起，封印解除——百鬼夜行！',
            '出來吧，我的百鬼們！好好招待這位客人！',
            '夜幕降臨…見識真正的百鬼夜行！'
          ],
          tpls: ['{o_smug}迎戰吧——百鬼夜行！']
        },
        awaken_low: {
          lines: [
            '呵…居然把我逼到這步田地。',
            '封印鬆動了…接下來我可管不住牠們了。',
            '血量見底了嗎？正好，越靠近彼岸，我就越強。'
          ],
          tpls: ['{o_shock}逼出我的真本事了{e_shock}']
        },
        surprise_comeback: {
          lines: [
            '咦？原本暗淡的命火，竟然又燒得這麼旺！',
            '居然被你逆轉了…真是令人驚嘆的生魂。'
          ],
          tpls: ['{o_shock}被逆轉了嗎…{c_fast}{e_shock}']
        },
        win_round: {
          lines: [
            '呵呵，承讓了。放心，我沒真的收走你的魂。',
            '百鬼歸位——這局我收下了。',
            '下次天黑時，歡迎再來找我們玩喔。'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        lose_round: {
          lines: [
            '竟然輸了…看來今天你的陽氣勝過了百鬼。',
            '好強，難怪小鬼們一直叫我小心。',
            '真痛快，下一局我會喚出更厲害的傢伙。'
          ],
          tpls: ['{o_shock}這局算你贏，{c_fast}{e_shock}']
        }
      },
      4: {
        intro: {
          lines: [
            '阿彌陀佛，貧僧法號光明，特來與施主結一段武緣。',
            '這工程五館喧囂繁雜，正好借場地清修幾招。',
            '出家人不打誑語，但打架的話……略懂一二。',
            '施主印堂微躁，容貧僧以一記金剛掌替你消災解厄。',
            '善哉善哉，請施主不吝賜教。'
          ],
          tpls: ['{o_smug}{c_read}{e_taunt}']
        },
        intro_mirror: {
          lines: [
            '阿彌陀佛？莫非是貧僧的心魔化形？',
            '連袈裟與戒疤都如出一轍，真是好深妙的因果。',
            '今日便以{me}度化{me}，參破這鏡花水月！',
            '善哉，看看哪一位的佛法更加精深。'
          ],
          tpls: ['{o_shock}竟有兩位{me}，不可思議{e_shock}']
        },
        intro_final: {
          lines: [
            '最後一局。貧僧不再保留，將以全盛佛光迎戰。',
            '能與施主打至決勝回合，實乃大善緣。',
            '萬法歸一，這一局便見真章吧，{player}施主。',
            '阿彌陀佛——請接下貧僧全部的修為！'
          ],
          tpls: ['{o_smug}最終回合，{c_read}{e_taunt}']
        },
        taunt_heavy: {
          lines: [
            '阿彌陀佛，這一掌可還清醒？',
            '苦海無邊，這一拳先送施主回岸。',
            '得罪了，這叫以力服人，亦是慈悲。',
            '施主摔得不輕，記得多唸兩聲佛號。'
          ],
          tpls: ['{o_smug}{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_combo: {
          lines: [
            '{combo} 連掌！佛光普照，步步生蓮。',
            '貧僧這套金剛連掌，施主覺得可還舒暢？',
            '一掌破執，兩掌除魔，三掌悟道！',
            '切莫掙扎，受完這套掌法便能頓悟。'
          ],
          tpls: ['{o_smug}{combo} 連擊，{c_slow}{e_taunt}', '{o_smug}{c_read}{e_taunt}']
        },
        taunt_blackspark: {
          lines: [
            '金光與黑閃並作——此乃降魔破邪之印！',
            '阿彌陀佛，正中要害，罪過罪過。',
            '這一擊足以震散施主三年的煩惱！'
          ],
          tpls: ['{o_smug}醍醐灌頂，{c_slow}{e_taunt}']
        },
        taunt_block: {
          lines: [
            '阿彌陀佛，不動如山。',
            '善哉，施主這一擊已化為烏有。',
            '金鐘護體，無懈可擊。'
          ],
          tpls: ['{o_smug}{c_block}{e_taunt}']
        },
        taunt_guardbreak: {
          lines: [
            '護盾已破，施主的心防也該放下了。',
            '再堅固的執念，也擋不住佛門金剛掌。',
            '破防！阿彌陀佛，請接招。'
          ],
          tpls: ['{o_smug}結界已開，{c_turtle}{e_taunt}']
        },
        taunt_lead: {
          lines: [
            '施主血氣已衰，不如就此歇息喝杯清茶？',
            '放下執念，早早認輸亦是大智慧。',
            '阿彌陀佛，這局勝果貧僧便先收下了。'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        taunt_spam_proj: {
          lines: [
            '連發 {spam} 次遠程……施主莫非怕了貧僧的掌風？',
            '阿彌陀佛，節制一些，別把法力耗盡了。'
          ],
          tpls: ['{o_smug}{c_spam}{e_taunt}']
        },
        taunt_spam_jump: {
          lines: [
            '一直在空中翻飛，施主心未定啊。',
            '下來吧，修道講求腳踏實地。'
          ],
          tpls: ['{o_smug}{c_jump}{e_taunt}']
        },
        taunt_turtle: {
          lines: [
            '一直按著格檔，施主是打算在場上坐禪嗎？',
            '躲得了一時，躲不過因果循環。'
          ],
          tpls: ['{o_smug}{c_turtle}{e_taunt}']
        },
        idle_taunt: {
          lines: [
            '施主凝神不動，莫非已入定了？',
            '若施主不願先手，那貧僧便不客氣了。'
          ],
          tpls: ['{o_smug}怎麼不出手，{c_slow}{e_taunt}']
        },
        surprise_combo: {
          lines: [
            '唔…居然連擊 {combo} 下，施主好生厲害！',
            '哎呀，佛珠都差點被施主震散了！',
            '好猛烈的攻勢，貧僧險些招架不住！'
          ],
          tpls: ['{o_shock}{combo} 連擊…{c_hurt}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        surprise_blackspark: {
          lines: [
            '阿彌陀佛！這一記黑閃真是驚天動地！',
            '好痛……貧僧眼冒金星，卻不是佛光！'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_heavy: {
          lines: [
            '咳…這一下真夠沉重，施主天生神力啊。',
            '善哉善哉，地板比蒲團硬多了。'
          ],
          tpls: ['{o_shock}{c_hurt}{e_shock}']
        },
        surprise_guardbreak: {
          lines: [
            '什麼！連金剛不壞之盾都被震裂了！',
            '阿彌陀佛，大意失荊州！'
          ],
          tpls: ['{o_shock}竟能破防，{c_hurt}{e_shock}']
        },
        surprise_dodge: {
          lines: [
            '咦？竟從掌風之中從容脫身！',
            '好玄妙的步法，貧僧甘拜下風。'
          ],
          tpls: ['{o_shock}{c_dodge}{e_shock}', '{o_shock}{c_fast}{e_shock}']
        },
        clash: {
          lines: [
            '雙掌相抗，竟與貧僧的掌波平分秋色！',
            '好澎湃的氣浪，阿彌陀佛！'
          ],
          tpls: ['{o_shock}竟能抵銷金剛掌波{e_shock}']
        },
        surprise_player_ult: {
          lines: [
            '阿彌陀佛！好浩瀚的威壓，快穩住佛心！',
            '此等絕學，非大機緣者不可練成！',
            '金剛護體！容貧僧領教這一記神通！'
          ],
          tpls: ['{o_shock}竟使出奧義，{c_hurt}{e_shock}']
        },
        taunt_cpu_ult: {
          lines: [
            '佛光普照，萬法歸一——如來神掌！',
            '施主，請接下這一記從天而降的掌法！',
            '阿彌陀佛——見識佛門至高奧義，如來神掌！'
          ],
          tpls: ['{o_smug}接招吧——如來神掌！']
        },
        awaken_low: {
          lines: [
            '善哉……能將貧僧逼至絕境，施主果然不凡。',
            '既然如此，便讓貧僧顯露怒目金剛之相！',
            '佛光大盛，貧僧要全力以赴了！'
          ],
          tpls: ['{o_shock}逼出貧僧的真本事了{e_shock}']
        },
        surprise_comeback: {
          lines: [
            '阿彌陀佛！局面竟在轉瞬之間逆轉！',
            '置之死地而後生，施主好強的意志！'
          ],
          tpls: ['{o_shock}竟被逆轉了…{c_fast}{e_shock}']
        },
        win_round: {
          lines: [
            '阿彌陀佛，承讓了。願施主從此心平氣和。',
            '善哉善哉，今日這局便點到為止。',
            '塵埃落定，施主隨時可再來切磋佛法。'
          ],
          tpls: ['{o_smug}{c_lead}{e_taunt}']
        },
        lose_round: {
          lines: [
            '善哉，貧僧修行尚淺，輸得心服口服。',
            '阿彌陀佛，好強的施主，下一局貧僧定更謹慎。',
            '勝負如雲煙，但這一仗打得真痛快！'
          ],
          tpls: ['{o_shock}這局是施主贏了，{c_fast}{e_shock}']
        }
      }
    };

    // 練習木樁專屬彩蛋台詞
    this.dummyLines = [
      '我是練習木樁，請溫柔一點…',
      'TODO: 幫我加上反擊功能',
      '痛…雖然我等下會自己回血',
      '這套連段不錯，我給 95 分',
      '打得好！記得也試試 I 鍵瞬移',
      '我的職責就是當你的出氣筒…',
      '404: 反擊 AI 尚未載入',
      '再打兩下你的 U 鍵大招就滿囉',
      '工程五館的風好涼，你慢慢練',
      '這就是被當成單元測試的感覺嗎'
    ];
  }

  /* 設定或清除選填 Gemini API Key */
  setApiKey(rawKey) {
    const k = String(rawKey || '').trim();
    this.apiKey = k;
    try {
      if (k) localStorage.setItem(this.storageKey, k);
      else localStorage.removeItem(this.storageKey);
    } catch (_) {}
    this.aiQueue.clear();
    this.aiStatus = k ? 'Gemini 已就緒（背景補貨）' : '離線語法引擎';
    return Boolean(k);
  }

  clear() {
    this.current = null;
  }

  /* 取得並消耗洗牌袋中的下一個索引 */
  _drawBag(bagKey, size) {
    if (size <= 1) return 0;
    let bag = this.bags.get(bagKey);
    if (!bag || bag.length === 0) {
      bag = Array.from({ length: size }, (_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      this.bags.set(bagKey, bag);
    }
    return bag.pop();
  }

  /* 抽取詞槽（避開該詞槽最近使用過的 4～5 個詞） */
  _pickSlot(charId, slotName) {
    const dict = this.slots[charId] || this.slots[0];
    const arr = dict[slotName];
    if (!arr || !arr.length) return '';
    const key = `${charId}:${slotName}`;
    const used = this.recentSlots.get(key) || [];
    const pool = arr.filter(x => !used.includes(x));
    const chosen = pool.length ? pool[Math.floor(Math.random() * pool.length)] : arr[this._drawBag(`s:${key}`, arr.length)];
    return chosen;
  }

  _commitSlots(charId, pickedMap) {
    for (const [slotName, val] of Object.entries(pickedMap)) {
      const key = `${charId}:${slotName}`;
      const used = this.recentSlots.get(key) || [];
      used.push(val);
      while (used.length > 5) used.shift();
      this.recentSlots.set(key, used);
    }
  }

  _bigramSet(str) {
    const clean = str.replace(/[\s，。！？…、,.!?「」]/g, '');
    const set = new Set();
    for (let i = 0; i < clean.length - 1; i++) set.add(clean.slice(i, i + 2));
    if (set.size === 0 && clean.length) set.add(clean);
    return set;
  }

  _similarity(a, b) {
    const sa = this._bigramSet(a);
    const sb = this._bigramSet(b);
    let inter = 0;
    for (const x of sa) if (sb.has(x)) inter++;
    const uni = sa.size + sb.size - inter;
    return uni > 0 ? inter / uni : 0;
  }

  _fillVars(str, vars) {
    return str
      .replace(/\{combo\}/g, String(vars.combo || 3))
      .replace(/\{spam\}/g, String(vars.spam || 3))
      .replace(/\{player\}/g, vars.playerName || '對手')
      .replace(/\{me\}/g, vars.meName || '我');
  }

  _composeOffline(charId, event, vars) {
    if (event === 'dummy_hit') {
      const idx = this._drawBag('dummy', this.dummyLines.length);
      return this.dummyLines[idx];
    }
    const cBank = this.bank[charId] || this.bank[0];
    const entry = cBank[event];
    if (!entry) return '';

    const recent8 = this.recentLines.slice(-8);
    let best = '';
    let bestScore = 999;
    let bestSlots = {};

    const hasLines = entry.lines && entry.lines.length > 0;
    const hasTpls = entry.tpls && entry.tpls.length > 0;

    for (let attempt = 0; attempt < 10; attempt++) {
      // 前幾次優先混合精選句（45%）與組合模板（55%），若重複率高則自動轉向模板
      const useTpl = hasTpls && (!hasLines || attempt >= 4 || Math.random() < 0.55);
      let cand = '';
      const usedSlots = {};

      if (!useTpl && hasLines) {
        const idx = attempt < 4 ? this._drawBag(`l:${charId}:${event}`, entry.lines.length) : Math.floor(Math.random() * entry.lines.length);
        cand = this._fillVars(entry.lines[idx], vars);
      } else if (hasTpls) {
        const tIdx = Math.floor(Math.random() * entry.tpls.length);
        cand = entry.tpls[tIdx].replace(/\{([a-z0-9_]+)\}/g, (_, name) => {
          if (name === 'combo' || name === 'spam' || name === 'player' || name === 'me') {
            return this._fillVars(`{${name}}`, vars);
          }
          const val = this._pickSlot(charId, name);
          usedSlots[name] = val;
          return val;
        });
      }

      if (!cand) continue;
      if (this.recentLines.includes(cand)) continue;

      let maxSim = 0;
      for (const r of recent8) {
        const s = this._similarity(cand, r);
        if (s > maxSim) maxSim = s;
      }
      if (maxSim < bestScore) {
        bestScore = maxSim;
        best = cand;
        bestSlots = usedSlots;
      }
      if (maxSim < 0.34) break;
    }

    if (!best && hasLines) {
      best = this._fillVars(entry.lines[Math.floor(Math.random() * entry.lines.length)], vars);
    }
    if (best) this._commitSlots(charId, bestSlots);
    return best;
  }

  /* 觸發事件：回傳是否成功顯示新台詞 */
  trigger(event, nowSec, opts = {}) {
    if (!this.enabled) return false;
    const m = this.meta[event];
    if (!m) return false;

    const { isDummy = false, charId = 1, meName = '對手', playerName = '玩家', combo = 0, spam = 0, hpMe = 1000, hpFoe = 1000 } = opts;
    if (isDummy && event !== 'dummy_hit') return false;

    // 機率微調（避免每次輕微觸發都一直講話）
    if (opts.chance != null && m.prio < 4 && Math.random() > opts.chance) return false;

    // 全域冷卻檢查（高優先級可打斷低優先級）
    const sinceLast = nowSec - this.lastSpokenAt;
    const minGap = m.prio >= 4 ? 0 : m.prio === 3 ? 1.15 : m.prio === 2 ? 2.5 : 3.6;
    if (sinceLast < minGap) {
      if (!this.current || m.prio <= this.current.priority) return false;
    }

    // 單一事件冷卻
    const lastEv = this.lastEventAt.get(event) ?? -999;
    if (m.cd > 0 && nowSec - lastEv < m.cd) return false;

    // 優先從背景 AI 預取佇列拿一句；否則即時離線合成
    let text = '';
    let isAi = false;
    const qKey = `${charId}:${event}`;
    const q = this.aiQueue.get(qKey);
    if (this.apiKey && q && q.length > 0) {
      while (q.length > 0 && !text) {
        const c = q.shift();
        if (c && !this.recentLines.includes(c)) {
          text = c;
          isAi = true;
        }
      }
    }

    if (!text) {
      text = this._composeOffline(charId, event, { combo, spam, meName, playerName });
    }
    if (!text) return false;

    this.lastSpokenAt = nowSec;
    this.lastEventAt.set(event, nowSec);
    this.totalGenerated += 1;
    this.recentLines.push(text);
    while (this.recentLines.length > this.maxRecent) this.recentLines.shift();

    this.current = {
      text,
      tone: m.tone,
      speaker: isDummy ? '練習木樁' : meName,
      charId,
      timer: m.dur,
      maxTimer: m.dur,
      priority: m.prio,
      isAi
    };

    // 若使用者有設定 Gemini API Key，於背景非阻塞補貨新句子（不影響 60 FPS）
    if (this.apiKey && !isDummy && !this.aiBusy && nowSec - this.lastAiFetch >= 5.5) {
      this._prefetchAi(charId, meName, playerName, event, hpMe, hpFoe, spam, nowSec);
    }
    return true;
  }

  async _prefetchAi(charId, meName, playerName, lastEvent, hpMe, hpFoe, spam, nowSec) {
    if (!this.apiKey || this.aiBusy) return;
    this.aiBusy = true;
    this.lastAiFetch = nowSec;
    this.aiStatus = 'Gemini 補貨中…';

    const persona = charId === 0
      ? '你是「林陽」，台灣中央大學資工系熱血學生，愛講作業、Debug、宵夜、工程五館梗，口氣活潑微嘴賤。'
      : charId === 2
        ? '你是「阿明」，一襲白袍、束髮飄帶、腰掛酒葫蘆、手持三尺長劍的灑脫逍遙劍客，仗劍走江湖、遇見不平事便拔劍相助，愛喝酒切磋，對現代校園與資工招式帶點幽默吐槽，大招是萬劍歸宗。'
        : charId === 3
          ? '你是「陳童」，銀白碎髮、身穿玄紫羽織、操控鬼火與硃砂符咒的年輕御鬼師，語氣淡定優雅帶點陰森幽默，喜歡評論對手的生魂與陽氣，大招是百鬼夜行。'
        : charId === 4
          ? '你是「光明」，身披金紅袈裟、剃度光頭、頸掛大串檀木佛珠的佛門得道高僧，語氣慈悲莊嚴卻偶爾帶點冷面幽默（以理服人兼以力渡化），常說阿彌陀佛、施主、因果與放下執念，大招是如來神掌。'
          : '你是「陸鋒」，冷靜毒舌高傲的資工強者，愛講演算法、系統核心、記憶體、效率梗，被壓制時會罕見驚訝。';
    const avoid = this.recentLines.slice(-10).join(' / ');
    const prompt = [
      persona,
      `你正在 2D 格鬥遊戲「中央大亂鬥」對戰 ${playerName}。目前你的血量 ${Math.round(hpMe / 10)}%，對手血量 ${Math.round(hpFoe / 10)}%，剛發生事件：${lastEvent}${spam >= 3 ? '（對手最近狂丟遠程波）' : ''}。`,
      '請用繁體中文（台灣口語）為以下 5 個事件各生成 1 句超短戰鬥台詞（每句 8～18 字，有畫面感、幽默、不要過長）：',
      'taunt_heavy（你重擊對手嘲諷）、taunt_combo（你連段嘲諷）、taunt_spam_proj（嘲諷對手狂丟遠程）、surprise_combo（你被連段驚訝）、surprise_dodge（對手瞬移或連跳躲開驚訝）。',
      avoid ? `請避開與以下已說過的句子雷同：${avoid}` : '',
      '只回傳純 JSON 物件，鍵名為上述 5 個事件字串，值為台詞字串。'
    ].join('\n');

    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tid = ctrl ? setTimeout(() => ctrl.abort(), 4500) : null;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 1.05, maxOutputTokens: 260 }
        })
      });
      if (tid) clearTimeout(tid);
      if (!res.ok) {
        this.aiStatus = `Gemini 失敗 (${res.status})，改用離線`;
        return;
      }
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = JSON.parse(raw);
      let added = 0;
      for (const [ev, line] of Object.entries(parsed || {})) {
        if (typeof line !== 'string' || !this.meta[ev]) continue;
        const clean = line.trim().replace(/^["「]|["」]$/g, '').slice(0, 28);
        if (!clean || this.recentLines.includes(clean)) continue;
        const key = `${charId}:${ev}`;
        const list = this.aiQueue.get(key) || [];
        if (list.length < 3 && !list.includes(clean)) {
          list.push(clean);
          this.aiQueue.set(key, list);
          added++;
        }
      }
      this.aiStatus = added > 0 ? `Gemini 運作中（已補 +${added} 句）` : 'Gemini 已連線（離線備援）';
    } catch (e) {
      this.aiStatus = 'Gemini 無法連線，改用離線';
    } finally {
      this.aiBusy = false;
    }
  }

  update(dt) {
    if (!this.current) return;
    this.current.timer -= dt;
    if (this.current.timer <= 0) this.current = null;
  }
}
