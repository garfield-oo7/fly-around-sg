/* What shops without a name on the map write over their doors: the trade, in English and often in Chinese. None of these is a shop's name.
   Numbers: 0 clothes, books or wares, 1 food, 2 groceries, 3 services, 4 medicine and scent, 5 hair and beauty.
   scripts/assets/letters_han.py reads the Chinese here and draws just those characters. */
const list=(s:string):[string,number][]=>s.trim().split(/\s*\n\s*/).flatMap(l=>{const k=+l[0];return l.slice(2).split(', ').map((n):[string,number]=>[n,k])});
/** By quarter: 0 the old Chinese streets and everywhere else, 1 the river, 2 Little India, 3 Kampong Glam, 4 the shops under a block of flats. */
export const TRADES:Record<number,[string,number][]>={
0:list(`0 TEXTILES, TAILOR, HARDWARE, FRAMES, BOOKS, ANTIQUES, CRAFTS, SHOES, SEAL CARVING, CALLIGRAPHY, JADE, CLOCKS & WATCHES, UMBRELLAS, LANTERNS, CROCKERY, KITCHENWARE, STATIONERY, TOYS, LUGGAGE, SILK, CHEONGSAM, GALLERY, SOUVENIRS, FLORIST
1 COFFEE, TEA HOUSE, NOODLES, PASTRIES, DUMPLINGS, ROAST DUCK, CLAYPOT RICE, STEAMBOAT, BEEF NOODLES, PRAWN NOODLES, BAK KUT TEH, DIM SUM, SOYA BEAN, HERBAL TEA, PORRIDGE, CHICKEN RICE
2 PROVISIONS, DRIED GOODS, SPICES, RICE, BAK KWA, TEA MERCHANT, JOSS PAPER, FRUITS
3 OPTICIAN, PRINTING, TRAVEL, GOLDSMITH, PAWNSHOP, DENTAL, PHOTO STUDIO, HOSTEL
4 HERBS, GINSENG, BIRD NEST, ACUPUNCTURE
5 HAIR, FOOT MASSAGE, BEAUTY`),
1:list(`1 SEAFOOD, BAR & GRILL, CURRY HOUSE, IZAKAYA, PUB, TAPAS BAR, SATAY, WINE BAR, NOODLE BAR, CHILLI CRAB, TANDOOR, TAPROOM, CAFE & BAR, RIVER BAR, OYSTER BAR, STEAKHOUSE, WHISKY BAR, RAMEN, TRATTORIA, CANTINA, BREWERY, SPORTS BAR, THAI KITCHEN, SEAFOOD GRILL, COCKTAILS, BRASSERIE, PEPPER CRAB, LIVE MUSIC`),
2:list(`0 SAREES, TAILOR, BANGLES, TEXTILES, BRASSWARE, SILK SAREES, PUNJABI SUITS, STAINLESS STEEL, COOKING POTS, LUGGAGE, MUSIC, BOOKS, WATCHES, ELECTRONICS
1 SWEETS, CURRY, BANANA LEAF, DOSA, BIRYANI, PRATA, VEGETARIAN MEALS, FISH HEAD CURRY, MASALA TEA, FILTER COFFEE, CHAAT
2 SPICES, PROVISIONS, GARLANDS, VEGETABLES, SPICE MILL, RICE & DHAL, INCENSE, MANGOES, COCONUTS, FRESH MILK, PRAYER ITEMS, BETEL LEAF
3 GOLD, MONEY CHANGER, MOBILE PHONES, TRAVEL, JEWELLERS, REMITTANCE, PHONE CARDS, COURIER
5 HAIR, HENNA, THREADING, BEAUTY PARLOUR`),
3:list(`0 BATIK, CARPETS, SILK, LACE, CANE & RATTAN, TEXTILES, VINTAGE, LEATHER, LAMPS, SCARVES, SARONGS, SONGKOK, PRAYER RUGS, BASKETS, BUTTONS, CURTAINS, CERAMICS, RECORDS, SNEAKERS, STREETWEAR, EYEWEAR, DENIM, JEWELLERY, GIFTS, PRINTS, HATS, BRIDAL
1 KEBAB, CAFE, MURTABAK, NASI PADANG, MEZZE, BAKLAVA, FALAFEL, COFFEE ROASTER, GELATO, TEA ROOM, PANCAKES, RAMEN, BURGERS, TEH TARIK
4 PERFUME, OUD & ATTAR
5 BARBER, TATTOO`),
4:list(`0 HARDWARE, BICYCLES, HOUSEHOLD GOODS, TAILOR, PET SHOP, STATIONERY, ELECTRICAL, FLORIST, BABY GOODS, FURNITURE, AQUARIUM, TOYS, BOOKS, SHOES
1 BAKERY, NOODLES, CHICKEN RICE, BUBBLE TEA, FISHBALL NOODLES, VEGETARIAN, CAKES, PORRIDGE
2 MINIMART, PROVISIONS, FRUITS, FROZEN FOOD, EGGS, RICE
3 CLINIC, LAUNDRY, TUITION, OPTICIAN, MOBILE PHONES, DENTAL, LOCKSMITH, ALTERATIONS, PAWNSHOP, RENOVATION, PRINTING
4 HERBS, TCM CLINIC
5 HAIR SALON, BEAUTY, FOOT MASSAGE, NAILS`)};
/** Which wares a trade of kind 0 sells, in the order of `wares` in spill.ts. What is not listed is small goods, 1. */
const SORT=['TEXTILES, TAILOR, SILK, CHEONGSAM, SAREES, SILK SAREES, PUNJABI SUITS, BATIK, SCARVES, SARONGS, VINTAGE, DENIM, STREETWEAR, BRIDAL, CURTAINS, LACE, CARPETS, PRAYER RUGS, BABY GOODS','','BOOKS, STATIONERY, CALLIGRAPHY, MUSIC, RECORDS, PRINTS','FRAMES, ANTIQUES, SHOES, JADE, CLOCKS & WATCHES, LUGGAGE, GALLERY, SEAL CARVING, LANTERNS, LEATHER, JEWELLERY, CERAMICS, HATS, SNEAKERS, EYEWEAR, WATCHES, LAMPS, FURNITURE, FLORIST, BASKETS, CANE & RATTAN, SONGKOK, CRAFTS'].map(s=>new Set(s.split(', ')));
export const sortOf=(name:string)=>{const i=SORT.findIndex(s=>s.has(name));return i<0?1:i};
/** What a shop lays out before its door. */
export type Goods='cloth'|'book'|'fruit'|'heap'|'bowl'|'jar'|'pack';
const LAID:[Goods,Set<string>][]=([['fruit','FRUITS, MANGOES, COCONUTS, VEGETABLES, EGGS'],['heap','SPICES, DRIED GOODS, RICE, RICE & DHAL, SPICE MILL, TEA MERCHANT, GARLANDS, BETEL LEAF, INCENSE'],['bowl','CROCKERY, KITCHENWARE, CERAMICS, BRASSWARE, STAINLESS STEEL, COOKING POTS, HOUSEHOLD GOODS, BASKETS']] as [Goods,string][]).map(([k,s])=>[k,new Set(s.split(', '))]);
/** By the trade on the board, else by what stands behind the glass (0 clothes, 1 small goods, 2 books, 3 single things). */
export const goodsOf=(name:string,kind:number,ware:number):Goods=>LAID.find(([,s])=>s.has(name))?.[0]??(/book|press/i.test(name)?'book':/textile|silk|batik|tailor|fabric|saree|carpet|fashion/i.test(name)?'cloth':undefined)??(kind===2?(name.length%3?'pack':'heap'):(['cloth','pack','book','jar'] as Goods[])[ware]??'pack');
/** Trades and dishes as Singapore writes them in Chinese. */
export const ZH:Record<string,string>={PROVISIONS:'杂货',TEXTILES:'布庄',TAILOR:'裁缝',COFFEE:'咖啡','TEA HOUSE':'茶馆','DRIED GOODS':'海味',HARDWARE:'五金',SPICES:'香料',FRAMES:'画框',NOODLES:'面馆',OPTICIAN:'眼镜',BOOKS:'书局',PRINTING:'印刷',HERBS:'药材',HAIR:'理发',ANTIQUES:'古玩',CRAFTS:'工艺品',RICE:'米粮',SHOES:'鞋店',TRAVEL:'旅行社',
  'SEAL CARVING':'刻印',CALLIGRAPHY:'书画',JADE:'玉器','CLOCKS & WATCHES':'钟表',UMBRELLAS:'雨伞',LANTERNS:'灯笼',CROCKERY:'瓷器',KITCHENWARE:'厨具',TOYS:'玩具',LUGGAGE:'皮箱',SILK:'丝绸',CHEONGSAM:'旗袍',GALLERY:'画廊',SOUVENIRS:'纪念品',FLORIST:'花店',PASTRIES:'糕饼',DUMPLINGS:'饺子','ROAST DUCK':'烧鸭','CLAYPOT RICE':'煲饭',STEAMBOAT:'火锅','BEEF NOODLES':'牛肉面','PRAWN NOODLES':'虾面','BAK KUT TEH':'肉骨茶','DIM SUM':'点心','SOYA BEAN':'豆花','HERBAL TEA':'凉茶','BAK KWA':'肉干','TEA MERCHANT':'茶庄','JOSS PAPER':'香烛',GOLDSMITH:'金饰',PAWNSHOP:'当铺',DENTAL:'牙科','PHOTO STUDIO':'照相',HOSTEL:'旅店',GINSENG:'人参','BIRD NEST':'燕窝',ACUPUNCTURE:'针灸','FOOT MASSAGE':'脚底按摩',
  MINIMART:'迷你市场',CLINIC:'诊所',BAKERY:'面包店','HAIR SALON':'美发',LAUNDRY:'洗衣',TUITION:'补习',FRUITS:'水果',BICYCLES:'脚车','HOUSEHOLD GOODS':'家庭用品',BEAUTY:'美容','PET SHOP':'宠物',STATIONERY:'文具','CHICKEN RICE':'鸡饭',ELECTRICAL:'电器','BABY GOODS':'婴儿用品',FURNITURE:'家具',AQUARIUM:'水族','BUBBLE TEA':'奶茶','FISHBALL NOODLES':'鱼圆面',VEGETARIAN:'素食',CAKES:'蛋糕','FROZEN FOOD':'冷冻食品',EGGS:'鸡蛋','MOBILE PHONES':'手机',LOCKSMITH:'锁匠',ALTERATIONS:'改衣',RENOVATION:'装修','TCM CLINIC':'中医',NAILS:'美甲',
  SEAFOOD:'海鲜',SATAY:'沙爹',ROJAK:'啰惹',LAKSA:'叻沙',DRINKS:'饮料',PORRIDGE:'粥','FISH SOUP':'鱼汤',DESSERTS:'甜品','BEE HOON':'米粉','ROAST MEAT':'烧腊','BAN MIAN':'板面','CARROT CAKE':'菜头粿',POPIAH:'薄饼','CURRY RICE':'咖喱饭','OYSTER OMELETTE':'蚝煎','WANTON MEE':'云吞面','DUCK RICE':'鸭饭','FRUIT JUICE':'果汁'};
/** What else a shop writes: on the plate that hangs over the walkway, by kind. The board already gives the trade. */
export const PLATE=[['SALE','WHOLESALE','GIFTS','NEW IN','REPAIRS','ENTRANCE'],['LUNCH','DINNER','TAKE AWAY','AIR-CON','KOPI','DRINKS'],['WHOLESALE','FRESH DAILY','DELIVERY','OPEN','BARGAINS'],['WALK IN','OPEN','UPSTAIRS','PASSPORT PHOTO','KEYS CUT'],['CONSULTATION','OPEN','TONICS'],['CUT & WASH','WALK IN','LADIES & GENTS']];
/** The small line under or beside a trade. A telephone number here starts with 0, which no number in Singapore does, so nobody's rings. */
export function small(h:number,kind:number){const n=(a:number,m:number)=>(h>>>a)%m,two=(v:number)=>String(v).padStart(2,'0');switch(n(3,6)){
  case 0:return`TEL 0${100+n(7,899)} ${1000+n(5,8999)}`;case 1:return`NO. ${2+n(6,190)}   TEL 0${100+n(9,899)} ${1000+n(4,8999)}`;
  case 2:return`OPEN DAILY ${8+n(7,4)}AM - ${7+n(11,4)}PM`;case 3:return kind===1?['EAT IN / TAKE AWAY','FRESH EVERY DAY','CLOSED MONDAYS','AIR-CON UPSTAIRS'][n(8,4)]:['WHOLESALE & RETAIL','WHOLESALE / IMPORT / EXPORT','ALL REPAIRS DONE','CLOSED SUNDAYS'][n(8,4)];
  case 4:return`${2+n(6,190)}-${two(1+n(9,30))}   TEL 0${100+n(10,899)} ${1000+n(6,8999)}`;default:return['TRADING','EAT IN / TAKE AWAY','OPEN DAILY','BY APPOINTMENT','WALK IN','CUT / WASH / COLOUR'][kind]??'TRADING'}}
