/**
 * aliases | kcal | protein | carbs | fat | grams per piece | grams per cup | grams per can
 * Macros are typical values per 100 g (or 100 ml). Grains and meat are cooked unless named dry or raw.
 * Compared with USDA SR 28 where that lists the same food; dishes are typical values.
 */
const TABLE = `
milk,whole milk|64|3.3|4.8|3.6|250|240
skim milk,skimmed milk,fat free milk|35|3.4|5|0.1|250|240
low fat milk,semi skimmed milk|47|3.4|4.9|1.5|250|240
oat milk|46|1|6.7|1.5|250|240
almond milk|15|0.5|0.3|1.2|250|240
soy milk|40|3.3|1.8|1.9|250|240
chocolate milk|77|3.4|10.5|2.2|250|240
egg,boiled egg,hard boiled egg,whole egg|143|12.6|0.7|9.5|55|220
egg white|52|11|0.7|0.2|33|240
whey,whey protein,protein powder,whey isolate,protein shake,protein|400|80|8|6|30|100
casein|370|80|6|2|30|100
protein bar|360|33|35|11|60|
creatine|0|0|0|0|5|
greek yogurt,greek yoghurt|73|9|4|2|170|245
yogurt,yoghurt|61|3.5|4.7|3.3|170|245
skyr|63|11|4|0.2|170|245
quark|67|12|4|0.2|250|245
kefir|52|3.4|4.6|2|250|240
cottage cheese|98|11|3.4|4.3|100|225
cheese,cheddar,gouda|390|25|1.5|32|25|110
mozzarella|280|22|2.2|20|125|110
feta|264|14|4|21|40|150
parmesan|400|36|4|27|10|100
cream cheese|340|6|4|34|30|230
butter|717|0.9|0.1|81|10|227
olive oil,oil|884|0|0|100|14|216
mayonnaise,mayo|690|1|1|75|15|220
ketchup|112|1.2|26|0.1|15|240
hummus|240|7.5|15|17|30|240
chicken,chicken breast|165|31|0|3.6|150|140
chicken thigh|209|26|0|11|110|140
chicken wing|254|24|0|17|35|
raw chicken,raw chicken breast|110|23|0|1.5|180|
turkey,turkey breast|140|29|0|2|120|140
beef,steak,sirloin|230|28|0|13|200|
ground beef,minced beef,beef mince,mince,minced meat|250|26|0|16|125|
burger patty|250|24|1|17|113|
pork,pork chop|231|26|0|14|150|
bacon|480|35|1.3|37|10|
ham|115|19|1.5|4|20|
salami|400|22|1.5|34|8|
sausage|300|14|3|26|75|
salmon|206|22|0|13|150|
tuna,canned tuna|116|26|0|0.8|110|146|110
cod,white fish,fish|105|23|0|0.9|150|
shrimp,prawn|99|24|0.2|0.3|12|
tofu|144|15|3|9|120|250
tempeh|192|20|8|11|100|
lentil|116|9|20|0.4|200|200|240
chickpea|164|8.9|27|2.6|160|165|240
black bean,kidney bean,bean|130|8.7|23|0.5|130|172|240
baked bean|94|5|16|0.4|200|250
rice,white rice|130|2.7|28|0.3|160|160
brown rice|123|2.7|26|1|160|195
dry rice,uncooked rice|360|7|79|0.6|75|185
pasta,spaghetti|158|5.8|31|0.9|200|140
dry pasta,uncooked pasta|360|12.5|72|1.5|80|100
noodle|138|4.5|25|2|200|160
couscous|112|3.8|23|0.2|160|157
quinoa|120|4.4|21|1.9|160|185
oat,oatmeal,porridge oat,rolled oat|379|13|67|6.5|50|80
porridge|71|2.5|12|1.5|250|234
granola|470|10|60|20|50|110
muesli|370|10|64|7|50|85
cornflake,cereal|375|7|82|1.5|35|30
potato,boiled potato|87|1.9|20|0.1|170|150
sweet potato|90|2|21|0.2|150|200
fry,french fry|312|3.4|41|15|120|
bread,toast,white bread|265|9|49|3.2|35|
wholegrain bread,brown bread,rye bread,sourdough|245|10|43|3|40|
bagel|257|10|50|1.7|100|
tortilla,wrap|310|8|51|8|60|
croissant|406|8|46|21|60|
pancake|227|6.4|28|10|40|
pizza|266|11|33|10|110|
burger,hamburger,cheeseburger|260|13|24|13|220|
banana|89|1.1|23|0.3|118|150
apple|52|0.3|14|0.2|180|110
orange|47|0.9|12|0.1|150|180
pear|57|0.4|15|0.1|175|140
grape|69|0.7|18|0.2|5|150
strawberry|32|0.7|7.7|0.3|12|150
blueberry|57|0.7|14|0.3|1.5|148
raspberry|52|1.2|12|0.7|4|123
berry,mixed berry,frozen berry|50|1|11|0.4|100|140
mango|60|0.8|15|0.4|200|165
pineapple|50|0.5|13|0.1|80|165
kiwi|61|1.1|15|0.5|70|180
watermelon|30|0.6|7.6|0.2|280|152
avocado|160|2|8.5|14.7|150|150
date,medjool date|282|2.5|75|0.4|15|150
raisin|299|3.1|79|0.5|30|150
broccoli|35|2.4|7|0.4|150|90
spinach|23|2.9|3.6|0.4|50|30
carrot|41|0.9|10|0.2|60|120
tomato|18|0.9|3.9|0.2|120|180
cucumber|15|0.7|3.6|0.1|150|100
bell pepper,paprika|31|1|6|0.3|120|150
onion|40|1.1|9|0.1|110|160
mushroom|22|3.1|3.3|0.3|18|70
salad,lettuce,mixed salad|17|1.2|3.3|0.2|80|40
corn|96|3.4|21|1.5|100|150
pea|81|5.4|14|0.4|80|145
almond|579|21|22|50|1.2|140
walnut|654|15|14|65|4|100
cashew|553|18|30|44|1.5|130
peanut|567|26|16|49|1|146
nut,mixed nut|600|19|20|52|30|140
peanut butter|588|25|20|50|16|258
almond butter|614|21|19|56|16|250
chia seed,chia|486|17|42|31|12|160
honey|304|0.3|82|0|21|340
jam|250|0.4|65|0.1|20|320
sugar|387|0|100|0|4|200
nutella|539|6.3|58|31|20|
chocolate,milk chocolate|535|7.6|59|30|20|
dark chocolate|570|7.8|46|40|20|
cookie|480|5.5|65|22|15|
ice cream|207|3.5|24|11|65|130
crisp,potato chip,chip|536|7|53|35|30|
popcorn|387|13|78|4.5|25|8
water,sparkling water|0|0|0|0|250|240
coffee,black coffee,espresso,americano|1|0.1|0|0|200|240
coffee with milk|15|0.8|1.1|0.8|220|240
latte|45|2.8|4.2|1.8|300|240
cappuccino|38|2.4|3.6|1.5|200|240
flat white|48|2.9|4.2|2.2|180|240
tea,green tea|1|0|0.3|0|250|240
orange juice,juice,apple juice|45|0.6|10.5|0.1|250|248
cola,coke,soda|42|0|10.6|0|330|248
coke zero,cola zero,diet coke,pepsi max|0|0|0|0|330|248
energy drink,red bull,monster|45|0.4|11|0|250|248
faxe kondi,sprite,fanta|40|0|9.8|0|330|248
chili con carne,chili|105|8|9|4|350|250
overnight oat|130|6|18|3.5|300|240
chili sauce,soy sauce,hot sauce|60|5|8|0.3|15|250
frozen veg,mixed vegetable,vegetable,veg|45|2.5|8|0.4|150|130
sugar free energy drink,monster zero,sugar free red bull|4|0|0.5|0|250|248
beer|43|0.5|3.6|0|330|240
wine,red wine,white wine|84|0.1|2.7|0|150|240
# Eggs
scrambled egg|149|10|1.6|11|61|220
fried egg,sunny side up egg,egg sunny side up|196|13.6|0.8|14.8|46|
poached egg|143|12.5|0.7|9.5|50|
omelette,omelet,egg omelette|154|10.6|0.6|11.7|120|
cheese omelette,ham and cheese omelette|190|13|1|15|150|
frittata|155|11|3|11|120|
quiche,quiche lorraine|290|9|18|20|150|
egg yolk|322|16|3.6|26.5|17|243
quail egg|158|13|0.4|11|9|
duck egg|185|12.8|1.5|13.8|70|
egg benedict|230|11|13|15|220|
shakshuka|90|5|6|5|300|250
egg salad|270|9|2|25|120|220
deviled egg|220|10|1.5|19|31|
french toast|229|7.7|25|10.8|65|
# Seafood
lobster,lobster tail,boiled lobster|89|19|0|0.9|145|145
lobster roll|230|14|23|9|200|
lobster bisque,shrimp bisque,bisque|100|5|7|6|300|245
crab,crab meat,king crab|97|19|0|1.5|135|135
crab cake|155|20|0.5|7.5|60|
crab stick,surimi,imitation crab|95|7.6|15|0.5|17|
crayfish,crawfish|82|17|0|1.2|10|
langoustine|90|19|0|1|25|
fried shrimp,shrimp tempura,tempura shrimp|242|21|11.5|12|15|
scampi,shrimp scampi|180|17|3|11|200|
shrimp cocktail|95|14|7|0.6|150|
scallop|111|20.5|5.4|0.8|20|
mussel,blue mussel|172|24|7.4|4.5|10|150
oyster|81|9.5|4.9|2.3|25|
clam|148|25.5|5|2|10|150
clam chowder|80|3.5|9|3.3|300|245
squid|92|15.6|3.1|1.4|100|
calamari,fried squid,fried calamari|175|18|7.8|7.5|120|
octopus|164|29.8|4.4|2.1|100|
cuttlefish|158|32.5|1.6|1.4|100|
snail,escargot|90|16|2|1.4|10|
caviar|264|24.6|4|17.9|16|
fish roe,roe,lumpfish roe|143|22|1.5|6.4|15|
smoked salmon,lox,gravlax,cured salmon|117|18.3|0|4.3|30|
raw salmon,salmon sashimi|208|20|0|13.4|25|
sashimi,tuna sashimi|125|23|0|3.5|20|
tuna steak,fresh tuna,ahi tuna,grilled tuna|184|30|0|6.3|170|
tuna in oil,canned tuna in oil|198|29|0|8.2|110|146|110
tuna salad|187|16|9.4|9.3|150|205
tuna melt|250|15|19|13|180|
trout,rainbow trout|168|24|0|7.4|150|
smoked trout|160|22|0|7.5|60|
mackerel|262|24|0|17.8|110||110
smoked mackerel|305|20|0|25|75|
mackerel in tomato,makrel i tomat|200|12|5|15|60||125
herring|203|23|0|11.6|140|
pickled herring,marinated herring|262|14|9.6|18|40|
sardine,canned sardine|208|24.6|0|11.5|12||90
anchovy|210|29|0|9.7|4|
haddock|90|20|0|0.6|150|
halibut|111|22.5|0|1.6|160|
plaice,flounder,dover sole,flatfish|86|15|0|2.4|130|
sea bass|124|23.6|0|2.6|150|
sea bream,snapper,red snapper|128|26|0|1.7|170|
tilapia|128|26|0|2.7|115|
catfish|144|18.4|0|7.2|140|
swordfish|172|23|0|7.9|170|
monkfish|97|18.6|0|2|150|
pollock|111|23.5|0|1.1|150|
perch|117|25|0|1.2|50|
carp|162|23|0|7.2|150|
eel,smoked eel|236|23.7|0|15|100|
fried fish,battered fish,breaded fish,fish fillet|232|15|17|12|120|
fish finger,fish stick|250|12|21|13|28|
fish and chips|215|9|21|10.5|400|
fishcake,fish cake,fiskefrikadelle|190|11|12|11|70|
fish soup|60|6|4|2.2|300|245
fish pie|110|7|10|4.5|350|
fish taco|190|9|20|8.5|130|
paella,seafood paella|145|8|19|4|350|240
# Sushi and Asian
sushi,sushi roll,maki,maki roll|145|5|28|1.3|25|
nigiri,salmon nigiri|150|7|24|2.8|35|
california roll|140|3.5|20|5|30|
poke bowl,poke|145|9|17|4.5|400|250
ramen|75|4|8.5|2.8|550|240
instant noodle,dry ramen,cup noodle|440|10|62|17|80|
pad thai|170|8|21|6|350|230
pho|45|3.5|5.5|0.9|600|240
spring roll|220|6|25|11|65|
summer roll,rice paper roll,fresh spring roll|115|5|20|1.5|90|
egg roll|250|8|24|13.5|80|
dumpling,gyoza,potsticker|200|8|25|7.5|25|
dim sum|190|9|20|8|30|
bao,bao bun,steamed bun|220|8|33|6|80|
wonton|210|9|24|8|18|
wonton soup|30|2.2|4.5|0.4|300|240
miso soup|35|2.5|4|1.2|240|240
fried rice,egg fried rice|170|4.7|28|4.3|250|165
chicken fried rice|165|8|23|4.2|300|165
sushi rice,sticky rice|145|2.7|32|0.2|150|175
teriyaki chicken,chicken teriyaki|165|18|9|6|220|
sweet and sour chicken,sweet and sour pork|205|10|23|8|250|
kung pao chicken|130|10|7|7|300|
orange chicken|255|12|24|12|250|
general tso chicken|290|13|24|16|250|
chow mein,fried noodle,lo mein|160|6|20|6|300|
beef and broccoli|125|10|7|6.5|300|
stir fry,chicken stir fry|105|10|7|4|350|
satay,chicken satay|215|20|6|12.5|30|
peanut sauce,satay sauce|290|9|16|22|30|255
kimchi|15|1.1|2.4|0.5|75|150
bibimbap|130|6|18|4|450|
bulgogi|180|17|8|9|200|
edamame|121|12|9|5.2|100|155
seaweed,nori|35|5.8|5.1|0.3|3|
seitan|140|25|6|2|100|
rice noodle|108|1.8|24|0.2|180|176
glass noodle,cellophane noodle|85|0.1|21|0.1|180|
egg noodle|138|4.5|25|2.1|200|160
udon|105|2.7|21.6|0.4|220|
soba|99|5|21|0.1|200|114
rice cake,puffed rice cake|387|8|82|2.8|9|
rice cracker|400|7.5|83|3.5|3|
prawn cracker|530|2|60|31|3|
coconut milk|197|2|2.8|21|100|226
light coconut milk|65|0.6|2|6|100|226
# Indian and Middle Eastern
curry,chicken curry|125|11|5|6.5|350|240
beef curry,lamb curry|140|11|5|8.5|350|240
vegetable curry|90|2.5|9|5|350|240
tikka masala,chicken tikka masala|140|11|6|8|350|240
butter chicken|150|11|5|9.5|350|240
korma,chicken korma|165|10|6|11|350|240
tandoori chicken,chicken tikka|150|24|3|4.5|180|
green curry,thai curry,red curry|120|7.5|5|8|350|240
dal,dahl,lentil curry|105|6|14|3|300|240
chana masala,chickpea curry|125|5|16|4.5|300|240
palak paneer|140|7|5|10.5|300|240
paneer|300|19|3.5|23|50|
biryani,chicken biryani|160|8|20|5|350|200
naan,naan bread,garlic naan|290|9|48|6|90|
roti,chapati|297|9.5|46|8|45|
papadum,poppadom|370|20|55|8|10|
samosa|300|5.5|32|17|80|
pakora,bhaji,onion bhaji|270|7|24|17|40|
raita|55|3|5|2.5|60|240
falafel|333|13|32|18|17|
kebab,doner kebab,shawarma,kebab meat|215|17|4|15|150|
kebab wrap,shawarma wrap,durum,chicken shawarma wrap|215|11|20|10|350|
shish kebab,lamb kebab,kofta|220|18|4|15|100|
gyro|215|11|18|11|300|
souvlaki|180|22|2|9|150|
tzatziki|80|4|4|5.5|30|240
baba ganoush|140|2.5|9|10.5|30|240
tabbouleh|120|2.5|14|6.5|150|160
bulgur|83|3.1|18.6|0.2|160|182
pita,pita bread|275|9|56|1.2|60|
halloumi|320|22|2|25|30|
moussaka|130|7|9|7.5|300|
dolma,stuffed grape leaf|160|2.5|19|8|30|
baklava|430|6.5|38|29|50|
tahini|595|17|21|54|15|240
harissa|80|2|10|3|15|
# Poultry
rotisserie chicken,roast chicken,whole chicken|190|27|0|9|150|140
roast chicken with skin,chicken with skin|239|27.3|0|13.6|150|140
fried chicken|269|24.8|8.5|14.5|140|
chicken drumstick,drumstick|195|26|0|9.5|75|
chicken leg|210|25|0|12|150|
raw chicken thigh|121|19.7|0|4.1|130|
minced chicken,ground chicken,chicken mince|189|23|0|10.9|125|
chicken nugget|296|15|15|19.5|17|
chicken tender,chicken strip|271|19|17|14|45|
buffalo wing,hot wing|260|22|3|18|35|
chicken schnitzel,breaded chicken,chicken cutlet|240|20|14|11.5|150|
chicken burger,chicken sandwich|245|13|24|11|200|
chicken salad|200|14|4|14.5|150|220
chicken caesar salad|135|11|4.5|8.5|300|
chicken soup,chicken noodle soup|35|3|3.5|1|300|240|400
chicken wrap|215|13|22|8.5|230|
chicken liver|167|24.5|0.9|6.5|100|
chicken heart|185|26|0.1|7.9|6|
chicken gizzard|154|30|0|2.7|80|
chicken sausage|170|16|3|10.5|75|
chicken cold cut,chicken ham,sliced chicken|105|20|1.5|2|15|
chicken kiev|250|16|12|15.5|150|
chicken parmesan|185|15|10|9.5|300|
coq au vin|130|14|3|6|350|
ground turkey,minced turkey,turkey mince|203|27|0|10.4|125|
turkey slice,turkey cold cut,turkey ham|105|17.5|3.5|2|15|
turkey bacon|370|29|4|26|8|
turkey burger|200|24|1|11|113|
turkey sandwich|215|14|23|7|200|
duck,roast duck|337|19|0|28.4|150|
duck breast|200|23.5|0|11|150|
duck confit|330|24|0|26|150|
goose|305|25|0|22|150|
foie gras|462|11.4|4.7|43.8|30|
quail|234|25|0|14|110|
pheasant|239|32|0|12|150|
ostrich|155|28|0|4|150|
# Beef, pork, lamb and game
ribeye,rib eye,ribeye steak,entrecote|291|24|0|22|250|
tenderloin,beef tenderloin,filet mignon,fillet steak,beef fillet|217|28.5|0|11|180|
t bone steak,porterhouse|247|24|0|16|300|
new york strip,strip steak,striploin|230|27|0|13|250|
flank steak|192|27.7|0|8.2|170|
skirt steak|235|26|0|14.5|170|
rump steak,round steak|185|30|0|6.5|200|
raw beef,raw steak|185|21|0|11|200|
lean ground beef,lean mince,lean beef mince|195|27|0|9|125|
raw ground beef,raw mince|254|17|0|20|125|
roast beef|175|27.5|0|6.5|100|
sliced roast beef,roast beef cold cut|115|19|1|3.5|15|
brisket,beef brisket|290|27|0|19.5|150|
short rib,beef rib|400|22|0|34|150|
beef stew,goulash|95|8.5|7|3.8|350|250
beef stroganoff|135|10|6|8|300|250
beef bourguignon|130|12|5|6|350|250
pot roast,braised beef|215|30|0|10|150|
carpaccio|150|18|1|8.5|100|
steak tartare,beef tartare|180|18|2|11|150|
corned beef|251|18|0.5|19|85|
pastrami|147|21.8|0.4|5.8|28|
beef jerky,jerky,biltong|350|35|14|18|28|
beef liver,liver,veal liver|175|26.5|5|4.8|100|
beef heart|165|28.5|0.2|4.7|100|
kidney,beef kidney|158|27|0|4.7|100|
beef tongue|284|19|0|22|85|
tripe|94|11.7|2|4|100|
bone marrow|786|6.7|0|84|15|
oxtail|260|30|0|15|150|
veal|175|29|0|6|150|
wiener schnitzel,schnitzel|235|20|12|12|180|
meatball|215|16|8|13|30|
meatloaf|205|16|8|12|130|
swedish meatball|225|14|8|15|25|
spaghetti and meatball|135|7|15|5|400|248
sloppy joe|165|10|16|7|180|
pork tenderloin,pork fillet|143|26|0|3.5|150|
pork loin|195|27|0|9|150|
pork belly|520|9.5|0|53|100|
roast pork,pork roast|230|27|0|13|150|
crispy pork belly,flæskesteg|330|22|0|27|150|
stegt flæsk|540|24|0|49|100|
pork shoulder|270|23|0|19|150|
pulled pork|195|19|9|9|150|
pulled chicken|155|20|8|5|150|
pork rib,sparerib,bbq rib,rib|320|23|5|23|200|
raw pork|180|20|0|11|150|
minced pork,ground pork,pork mince|297|25.7|0|20.8|125|
pork schnitzel|250|19|14|13|150|
pork knuckle|250|24|0|17|300|
gammon,ham steak|155|22|1|7|150|
prosciutto,parma ham,serrano ham|225|28|0.3|12.5|12|
pancetta,lardon,bacon bit|400|18|1|36|15|
canadian bacon,back bacon|185|28|1.8|7|25|
chorizo|455|24|1.9|38|30|
pepperoni|494|22|1.2|45|2|
mortadella,bologna|310|15|4|26|20|
bratwurst|297|12|3|26|85|
hot dog sausage,frankfurter,wiener|290|11|4|26|50|
hot dog,hotdog|247|10|18|14.5|120|
haggis|260|13|17|16|150|
black pudding,blood sausage|379|14.6|1.3|34.5|50|
liver pate,leverpostej,pate|285|11|7|24|20|
spam|310|13|4.6|27|56|
pork rind,crackling|544|61|0|31|15|
lamb,roast lamb,leg of lamb|258|25.6|0|16.5|150|
lamb chop,lamb rack|316|25|0|23.5|80|
lamb shank|180|28|0|6.7|200|
ground lamb,minced lamb|283|24.8|0|19.6|125|
venison,deer|158|30|0|3.2|150|
wild boar|160|28|0|4.4|150|
rabbit|197|29|0|8|150|
bison|180|25.4|0|8.6|120|
horse|175|28|0|6|120|
# Dairy
lactose free milk|50|3.4|4.8|1.8|250|240
buttermilk|40|3.3|4.8|0.9|250|245
raw milk,goat milk|69|3.6|4.5|4.1|250|244
condensed milk|321|7.9|54|8.7|20|306
evaporated milk|134|6.8|10|7.6|30|252
rice milk|47|0.3|9.2|1|250|240
coconut milk drink,coconut drink|20|0.2|2.7|0.9|250|240
pea milk|40|3.3|0.4|2.8|250|240
protein milk|50|6|4.8|0.5|250|240
milkshake,chocolate milkshake,vanilla milkshake|115|3.5|18|3.2|350|240
hot chocolate,cocoa drink|77|3.5|10.7|2.3|250|250
low fat greek yogurt,fat free greek yogurt|59|10|3.6|0.4|170|245
full fat greek yogurt|115|6|4|9.5|170|245
vanilla yogurt,fruit yogurt,strawberry yogurt|95|4|15|2.2|150|245
vanilla skyr,strawberry skyr,fruit skyr|72|9|8.5|0.2|150|245
protein yogurt|65|10|5|0.3|200|245
protein pudding|78|10|6.5|1.5|200|
drinking yogurt,yogurt drink|72|2.8|12|1.4|250|245
soy yogurt|55|4|3|2.6|150|245
coconut yogurt|120|1.2|6|10|125|245
cream,heavy cream,whipping cream,double cream|340|2.8|2.7|36|15|238
whipped cream|257|3.2|12.5|22|15|60
half and half,cooking cream,single cream|130|3|4.3|11.5|15|242
sour cream|198|2.4|4.6|19.4|30|230
creme fraiche|300|2.4|2.8|30|30|230
low fat cheese,light cheese,reduced fat cheese|250|30|1|14|25|110
swiss cheese,emmental,gruyere|393|27|1.4|31|25|110
edam,havarti|365|25|1.5|29|25|
danbo,skæreost|340|25|1|26|20|
brie,camembert|320|20.5|0.5|26|30|
blue cheese,gorgonzola,roquefort|353|21.4|2.3|28.7|30|135
goat cheese,chevre|290|19|1|23.5|30|
ricotta|160|11|4|11.5|60|246
mascarpone|430|4.5|4.5|44|30|230
burrata|290|14|2|25|100|
provolone|351|25.6|2.1|26.6|25|
manchego,pecorino|420|28|1|34|25|
american cheese,cheese slice,processed cheese|330|18|5|26|20|
string cheese,cheese stick|290|24|2|21|28|
babybel|310|22|0.5|25|20|
smoked cheese|320|21|1|26|25|
light cream cheese|200|7.5|7|16|30|240
cheese sauce|175|8|7|13|60|245
fried mozzarella,mozzarella stick|310|14|24|17|28|
ghee,clarified butter|876|0.3|0|99|13|205
margarine,plant butter|717|0.2|0.7|80|10|227
light butter|500|0.5|0.5|55|10|
# Protein and supplements
vegan protein,plant protein,pea protein|385|76|7|6|30|100
clear whey|350|85|3|0.5|25|
mass gainer,weight gainer|385|20|70|3|150|
collagen,collagen powder|360|90|0|0|10|
egg white protein|370|82|6|0|30|
protein pancake|195|18|20|4.5|60|
protein cookie|390|22|42|15|60|
protein ice cream|110|8|14|3|100|
protein milkshake,protein drink,ready to drink protein|62|8|5|1|330|240
barebell|360|36|31|14|55|
energy gel|260|0|65|0|40|
maltodextrin,dextrose|380|0|95|0|30|
bcaa,eaa,amino acid|0|0|0|0|10|
pre workout|0|0|0|0|10|
electrolyte|10|0|2.5|0|5|
fish oil,omega 3|900|0|0|100|1|
meal replacement,huel,soylent|400|29|37|13|100|
# Breakfast, grains and bread
overnight oat with protein,protein oat,proat|125|10|14|3|350|240
oat bran|246|17|66|7|30|94
granola bar,muesli bar,cereal bar|430|7|66|16|35|
flapjack|460|6|58|23|60|
cereal with milk,cereal and milk,cornflake with milk,cornflake and milk|115|4|19|2.2|280|240
muesli with milk,granola with milk,muesli and milk,granola and milk|150|5.5|21|4.8|280|240
weetabix,wheat biscuit|362|12|69|2|19|
special k|375|9|79|1.5|35|32
cheerio|380|12|73|6.7|30|28
frosted flake,frosties|375|4.5|87|0.6|35|37
coco pop,chocolate cereal|385|6|84|2.5|35|32
rice krispy,puffed rice|385|6.5|86|1|30|26
all bran|335|14|48|3.5|40|60
fruit loop|385|6|85|4|30|29
semolina|360|12.7|73|1.1|50|167
grits,polenta|71|1.7|15|0.5|240|240
cream of wheat|50|1.5|10.5|0.2|250|240
buckwheat|92|3.4|20|0.6|160|168
millet|119|3.5|23.7|1|160|174
barley,pearl barley|123|2.3|28|0.4|160|157
spelt,farro|127|5.5|26|0.9|160|194
freekeh|125|5|25|1|160|
wild rice|101|4|21|0.3|160|164
basmati rice,jasmine rice|130|2.8|28.5|0.3|160|160
risotto|140|4|20|5|300|240
rice pudding,risengrød,rice porridge|115|3.5|18|3|250|240
risalamande|210|3|20|13|150|
øllebrød|110|3|22|0.8|250|
flour,wheat flour|364|10|76|1|10|125
almond flour|600|21|20|53|10|96
coconut flour|400|18|60|13|10|112
cornstarch|381|0.3|91|0.1|8|128
wheat germ|360|23|52|9.7|10|115
breadcrumb,panko|395|13|72|5.3|15|108
baguette,french bread|272|10.8|52|2.4|60|
ciabatta|270|9|50|3.8|80|
focaccia|290|8|42|10|80|
garlic bread|350|8|42|17|40|
brioche|350|9|50|13|50|
bun,burger bun,bread roll,hot dog bun,hamburger bun|279|9.8|50|4|50|
crusty roll,rundstykke|275|9|54|2.5|55|
danish rye bread,rugbrød|210|6|39|2.5|45|
pumpernickel|250|8.7|47.5|3|30|
crispbread,crisp bread,knækbrød,ryvita|350|9|68|2.5|10|
seed crispbread|480|16|30|30|15|
english muffin|227|8.9|44|1.7|57|
raisin bread|274|7.9|52|4.4|30|
banana bread|326|4.3|54.6|10.5|60|
cornbread|314|7|49|10|60|
corn tortilla|218|5.7|44.6|2.9|26|
protein bread|260|22|10|13|40|
gluten free bread|250|4|46|5.5|35|
waffle|291|7.9|33|14|75|
crepe,thin pancake,pandekage|195|6.5|24|8|55|
american pancake|227|6.4|28|10|40|
æbleskive|230|6|33|8|25|
cracker,saltine|420|9.5|74|9|4|
digestive biscuit,digestive|480|7|63|21|15|
pretzel|380|10|80|2.6|30|
soft pretzel|338|8.2|69|3.1|115|
crouton|407|12|73|6.6|7|30
# Pasta, pizza and mains
wholegrain pasta,wholewheat pasta,whole wheat pasta|149|6|30|1.7|200|140
gluten free pasta|150|2.6|32|0.8|200|140
protein pasta,chickpea pasta,lentil pasta|165|12|23|2.2|200|140
spaghetti bolognese,pasta bolognese,bolognese|135|8|15|4.5|400|248
bolognese sauce,meat sauce|110|8.5|6|5.8|150|250
spaghetti carbonara,pasta carbonara,carbonara|200|9|21|9|350|
pasta alfredo,fettuccine alfredo,alfredo|190|6|20|9.5|350|
chicken alfredo|175|11|15|8|400|
pesto pasta,pasta with pesto|215|6|25|10|300|
pasta salad|160|4.5|20|7|250|
pasta with tomato sauce,pasta arrabbiata,pasta pomodoro|115|3.8|20|2.2|350|
lasagna,lasagne|135|8.5|12|6|350|
vegetable lasagna|110|5|12|4.7|350|
mac and cheese,macaroni and cheese|165|6.8|19.5|6.5|250|200
macaroni,penne,fusilli,tagliatelle,linguine,fettuccine|158|5.8|31|0.9|200|140
ravioli,tortellini|175|7.5|25|5|250|
gnocchi|150|3.5|32|0.6|200|
cannelloni|140|7.5|12|7|300|
pizza slice|266|11|33|10|110|
margherita pizza,cheese pizza,pizza margherita|250|11|32|8.5|110|
pepperoni pizza|285|12|31|12.5|110|
hawaiian pizza,ham pizza|240|11|30|8|115|
meat pizza,meat lover pizza|290|13|29|13.5|120|
whole pizza|260|11|32|9.5|400|
frozen pizza|255|10.5|30|10|350|
calzone|250|10.5|29|10|300|
burrito|190|8.5|23|7|300|
chicken burrito|175|10|21|5.5|350|
burrito bowl|130|8|15|4.5|450|
taco|210|9.5|18|11|95|
quesadilla,cheese quesadilla|290|13|25|15.5|150|
enchilada|165|8|15|8.5|200|
fajita|155|10|15|6|200|
nacho|345|8|36|19|150|
tortilla chip,dorito|497|7|63|24|30|
guacamole|155|2|8.5|14.5|30|230
tamale|185|6.5|18|10|140|
empanada|290|9|28|16|100|
shepherd pie,cottage pie|110|6|10|5|350|
meat pie,beef pie|250|9|22|14|150|
chicken pot pie,chicken pie|215|7|20|12|250|
sausage roll|320|9|25|21|100|
yorkshire pudding|210|6.5|25|9.5|35|
stuffing|177|3.2|21.7|8.6|100|200
stuffed pepper|100|6|9|4.5|250|
jambalaya|130|8|14|4.5|350|240
gumbo|90|6.5|6|4.5|350|240
ratatouille|60|1.2|6|3.5|250|240
frikadelle,danish meatball,frikadeller|230|15|9|15|60|
hakkebøf|240|24|2|15|150|
smørrebrød,open sandwich|200|9|21|9|110|
pølse,rød pølse|270|11|4|23|80|
ribbensteg|330|22|0|27|150|
boller i karry|120|7|8|6.5|350|
hash,biksemad|150|8|14|7|350|
tarteletter,tartelet|190|9|13|11|100|
# Sandwiches and fast food
sandwich,ham sandwich,ham and cheese sandwich,cheese sandwich|235|12|27|8.5|150|
grilled cheese,cheese toastie,grilled cheese sandwich,toastie|320|12.5|28|17.5|120|
club sandwich|225|13|18|11|250|
blt,blt sandwich|260|10|24|14|160|
egg sandwich|240|9.5|23|12|150|
tuna sandwich|220|11|24|8.5|160|
peanut butter and jelly,pb and j,pbj,peanut butter and jelly sandwich|350|11|43|15|100|
sub sandwich,subway sandwich,footlong|190|10|24|6|230|
panini|255|13|27|10.5|200|
double cheeseburger,double burger|270|15.5|19|15|170|
bacon burger,bacon cheeseburger|280|15|19|16|230|
veggie burger,vegan burger,plant burger|180|16|11|8.5|113|
big mac|257|12|20|15|215|
quarter pounder|260|15|20|13|200|
mcchicken|250|9.7|27|12.5|150|
whopper|235|10|18|14|280|
mcnugget|270|14|16|17|16|
filet o fish|275|11|27|13.5|140|
mcflurry|175|3.5|26|6|250|
happy meal|240|9|30|9.5|250|
curly fry,wedge,potato wedge|200|3|27|9|150|
sweet potato fry|260|2|33|13.5|120|
cheese fry,loaded fry|290|7|30|16|200|
poutine|225|7|22|12|350|
onion ring|330|4.5|38|18|10|
corn dog|260|8.5|27|13|90|
fried rice ball,arancini|220|7|26|10|80|
# Potatoes and sides
baked potato,jacket potato|93|2.5|21|0.1|200|
mashed potato,potato mash|113|1.9|17|4.2|200|210
roast potato,roasted potato|150|3|26|4|150|
fried potato,pan fried potato|175|3|26|7|150|
new potato|75|1.8|17|0.1|50|150
potato salad|143|2.7|11|8.2|150|250
hash brown|265|3|28|15.5|55|
potato gratin,scalloped potato,flødekartofler|130|3.5|12|7.5|200|245
brunede kartofler,caramelized potato|125|1.7|24|2.8|150|
potato pancake,latke|268|6.1|27.8|14.8|37|
rosti|170|2.5|22|8|100|
tater tot|215|2.3|28|10.5|8|
coleslaw|150|1|13|10.5|100|120
# Soups
soup,vegetable soup,minestrone|35|1.5|6|0.8|300|240|400
tomato soup|45|1|8|1|300|245|400
potato soup,leek soup,potato leek soup|70|1.7|8.5|3.3|300|245
pumpkin soup,carrot soup,butternut squash soup|50|1|7|2.2|300|245
mushroom soup,cream of mushroom soup|65|1.3|5.5|4.3|300|245|400
lentil soup,pea soup,split pea soup|65|4.5|10|0.9|300|245|400
onion soup,french onion soup|70|3.5|7|3.2|300|245
goulash soup|65|5|5.5|2.5|300|245
broth,stock,bone broth,chicken broth,beef broth,chicken stock|10|1.5|0.4|0.2|250|240
tom yum|35|3|3.5|1|350|240
tom kha,tom kha gai|85|5|4|5.8|350|240
gazpacho|40|0.8|4.5|2|300|245
# Beans and plant protein
white bean,cannellini bean,butter bean|125|8.5|22|0.4|130|179|240
pinto bean|143|9|26|0.7|130|171|240
refried bean|91|5|15|1.2|120|240
soybean,soy bean|172|18|8.4|9|100|172
green bean,string bean,haricot vert|35|1.9|7.9|0.3|100|125
broad bean,fava bean|110|7.6|19.6|0.4|100|170
split pea|118|8.3|21|0.4|150|196
lentil salad|130|7|16|4.5|200|
firm tofu|144|17|2.8|8.7|120|250
smoked tofu,fried tofu|190|18|4|12|100|250
silken tofu|55|5|2.5|2.7|120|250
soy chunk,tvp,textured vegetable protein|330|50|30|2|30|
vegan mince,plant based mince,beyond meat|215|17|6|14|113|
quorn|100|14|4|2.5|75|
vegan sausage,veggie sausage|210|14|11|12|60|
vegan cheese|290|1|22|23|25|
nutritional yeast|380|50|36|6|5|60
# Vegetables
asparagus|22|2.4|4.1|0.2|18|180
artichoke|53|2.9|12|0.3|120|168
aubergine,eggplant|35|0.8|8.7|0.2|250|99
beetroot,beet|44|1.7|10|0.2|80|170
brussel sprout|36|2.6|7.1|0.5|20|155
cabbage,white cabbage,red cabbage|25|1.3|5.8|0.1|100|89
pickled red cabbage,rødkål|75|1|17|0.2|75|150
sauerkraut|19|0.9|4.3|0.1|75|142
cauliflower|25|1.9|5|0.3|150|107
cauliflower rice|25|1.9|5|0.3|150|107
celery|14|0.7|3|0.2|40|101
celeriac|42|1.5|9.2|0.3|100|156
chinese cabbage,bok choy,pak choi|13|1.5|2.2|0.2|100|70
courgette,zucchini|17|1.2|3.1|0.3|200|124
kale|35|2.9|4.4|1.5|50|25
leek|61|1.5|14|0.3|90|89
fennel|31|1.2|7.3|0.2|150|87
garlic|149|6.4|33|0.5|3|136
ginger|80|1.8|18|0.8|5|96
chilli pepper,jalapeno,fresh chili|35|1.5|7.5|0.4|15|90
parsnip|71|1.3|17|0.3|100|156
pumpkin|26|1|6.5|0.1|150|116
butternut squash,acorn squash|45|1|11.7|0.1|150|205
spaghetti squash|27|0.6|6.5|0.3|155|155
radish|16|0.7|3.4|0.1|5|116
turnip,swede,rutabaga|37|1.1|8.6|0.2|120|140
spring onion,scallion,green onion|32|1.8|7.3|0.2|15|100
red onion,shallot|45|1.4|10|0.1|80|160
arugula,rocket|25|2.6|3.7|0.7|20|20
iceberg lettuce,romaine|15|1.1|3|0.2|80|50
watercress|11|2.3|1.3|0.1|20|34
swiss chard,chard|19|1.8|3.7|0.2|50|36
bean sprout|30|3|5.9|0.2|50|104
bamboo shoot|19|1.7|3.2|0.4|50|120
water chestnut|50|0.9|12|0.1|50|124
okra|33|1.9|7.5|0.2|100|100
sugar snap,snow pea,mangetout,sugar snap pea|42|2.8|7.6|0.2|50|63
cherry tomato|18|0.9|3.9|0.2|15|150
sun dried tomato|258|14|56|3|5|54
canned tomato,chopped tomato|24|1.2|4.5|0.2|200|240|400
tomato puree,tomato paste|82|4.3|19|0.5|15|262
corn on the cob,corn cob|96|3.4|21|1.5|100|
baby corn,canned corn|75|2.5|15|1.2|80|150|280
olive,green olive,black olive|130|0.9|5|12.5|4|135
pickle,gherkin,pickled cucumber|20|0.5|4|0.2|35|150
caper|23|2.4|4.9|0.9|5|
cassava,yuca|160|1.4|38|0.3|150|206
plantain,fried plantain|155|1.3|32|3.5|150|154
yam|116|1.5|27.5|0.1|150|136
greek salad|95|3|4.5|7.5|250|
caesar salad|145|4.5|6.5|11.5|200|
caprese,caprese salad|175|10|3|14|200|
nicoise salad|110|7.5|5.5|6.5|350|
cobb salad|140|10.5|3|9.5|350|
seaweed salad|70|1.5|9|3.2|100|
fried onion,crispy onion|590|6|40|44|10|
# Fruit
green apple,red apple|52|0.3|14|0.2|180|110
apricot|48|1.4|11|0.4|35|155
dried apricot|241|3.4|63|0.5|8|130
blackberry|43|1.4|9.6|0.5|5|144
cherry|63|1.1|16|0.2|8|138
clementine,mandarin,tangerine,satsuma|50|0.8|12.5|0.2|75|195
coconut,coconut meat|354|3.3|15|33|45|80
desiccated coconut,shredded coconut,dried coconut|660|6.9|24|65|10|93
cranberry|46|0.5|12|0.1|2|100
dried cranberry|308|0.2|83|1.1|20|120
currant,redcurrant,blackcurrant|58|1.4|14.5|0.3|50|112
dragon fruit,pitaya|57|0.4|15|0.1|200|227
fig|74|0.8|19|0.3|50|
dried fig|249|3.3|64|0.9|8|149
grapefruit|42|0.8|11|0.1|230|230
guava|68|2.6|14.3|1|55|165
lemon,lime|29|1.1|9.3|0.3|60|212
lychee|66|0.8|16.5|0.4|10|190
cantaloupe,melon,honeydew,galia melon|35|0.7|8.5|0.2|200|160
nectarine|44|1.1|10.6|0.3|140|143
papaya|43|0.5|11|0.3|200|145
passion fruit|97|2.2|23|0.7|18|236
peach|39|0.9|9.5|0.3|150|154
persimmon|70|0.6|18.6|0.2|170|
plum|46|0.7|11.4|0.3|66|165
prune|240|2.2|64|0.4|9|174
pomegranate|83|1.7|18.7|1.2|150|174
rhubarb|21|0.9|4.5|0.2|50|122
starfruit|31|1|6.7|0.3|90|132
jackfruit|95|1.7|23|0.6|100|165
gooseberry|44|0.9|10|0.6|5|150
acai|70|1|4|5|100|
acai bowl|140|2|24|4.5|350|240
fruit salad,mixed fruit,fruit|55|0.7|13.5|0.2|150|150
canned fruit,canned peach,canned pineapple|65|0.4|16.5|0.1|120|250
applesauce|50|0.2|12.5|0.1|100|244
dried fruit|290|2.5|74|0.5|30|140
banana chip|519|2.3|58|34|30|72
fruit leather|350|1|82|2|20|
smoothie,fruit smoothie|55|0.8|12.5|0.3|300|245
green smoothie|45|1.2|10|0.3|300|245
protein smoothie|75|7|8.5|1.3|400|245
# Nuts, seeds and spreads
hazelnut|628|15|17|61|1.4|135
pistachio|560|20|27|45|0.7|123
pecan|691|9|14|72|1.5|109
macadamia|718|8|14|76|2.5|134
brazil nut|659|14|12|67|5|133
pine nut|673|14|13|68|10|135
chestnut|213|2.4|46|2.2|10|143
salted peanut,roasted peanut|599|28|15.3|52.5|1|144
trail mix|462|14|45|29|40|150
sunflower seed|584|21|20|51|10|140
pumpkin seed|559|30|11|49|10|129
flaxseed,linseed|534|18|29|42|10|168
sesame seed|573|18|23|50|9|144
hemp seed|553|32|8.7|49|10|160
poppy seed|525|18|28|42|9|141
cashew butter|587|18|28|49|16|256
hazelnut spread,chocolate spread|540|6|58|31|20|
powdered peanut butter,pb2|390|46|31|13|12|
marmalade,orange marmalade|246|0.3|66|0|20|320
maple syrup|260|0|67|0.1|20|315
agave syrup,agave|310|0.1|76|0.5|20|330
syrup,date syrup,golden syrup|290|0.5|73|0.1|20|320
stevia,sweetener|0|0|0|0|1|
brown sugar|380|0.1|98|0|4|220
marmite,vegemite|240|34|24|0.9|5|
lemon curd|290|2|55|7|20|
# Sauces and oils
coconut oil,vegetable oil,sunflower oil,rapeseed oil,canola oil,sesame oil,avocado oil|884|0|0|100|14|218
cooking spray|790|0|0|90|1|
light mayo,light mayonnaise|270|0.6|8|26|15|240
mustard,dijon mustard|66|4.4|5.8|4|5|249
remoulade|360|0.8|17|32|15|230
bearnaise,bearnaise sauce,hollandaise,hollandaise sauce|480|2|3|51|30|
bbq sauce,barbecue sauce|172|0.8|41|0.6|17|280
sweet chili sauce|230|0.5|55|0.4|15|
sriracha,tabasco|93|1.9|19|0.9|5|
teriyaki sauce|89|5.9|15.6|0|18|288
hoisin sauce|220|3.3|44|3.4|16|
oyster sauce|51|1.4|11|0.3|16|
fish sauce|35|5.1|3.6|0|18|
worcestershire sauce|78|0|19.5|0|17|
tomato sauce,pasta sauce,marinara|50|1.5|8|1.5|125|250
pesto|450|5|6|45|15|240
gravy,brown sauce|50|1.2|5|2.8|60|240
aioli,garlic mayo|650|1.2|2|71|15|
caesar dressing|540|2.2|3.3|57.8|15|
ranch,ranch dressing|430|1.3|5.9|44.5|15|
thousand island,burger sauce,burger dressing|380|1.1|14.6|35|15|
vinaigrette,salad dressing,dressing,italian dressing|290|0.3|9|28|15|
balsamic vinegar|88|0.5|17|0|15|255
vinegar,apple cider vinegar|21|0|0.9|0|15|240
salsa|36|1.5|7|0.2|30|260
curry paste|110|2.5|12|6|15|
peri peri sauce|85|1|7|5.5|15|
# Sweets and baking
white chocolate|539|5.9|59|32|20|
chocolate bar|535|7.6|59|30|45|
snicker|488|7.5|61|23.5|50|
mars bar|448|4|70|17|51|
twix|502|4.7|64|25|50|
kit kat|518|6.5|64.6|26|42|
bounty|487|3.7|59|26|57|
milky way|455|4|72|17|22|
kinder bueno|572|8.6|49.5|37|43|
kinder egg,kinder chocolate|566|8.7|53.5|35|20|
toblerone,daim|530|5|61|29|35|
oreo|475|5|69|20|11|
reese,peanut butter cup|515|10|55|31|21|
mms,peanut mms,smartie|495|7|65|23|45|
malteser|498|7.3|63|24|37|
ferrero rocher,praline,chocolate truffle|590|7.5|45|42|12.5|
marshmallow|318|1.8|81|0.2|7|50
gummy bear,haribo,wine gum,gummy,gummi bear|343|6.5|77|0.3|3|
candy,sweet,hard candy,lollipop,bolcher|390|0.2|97|0.2|5|
liquorice,licorice|340|3.5|78|0.8|5|
caramel,toffee,fudge|400|3|76|9.5|10|
nougat|430|5|72|13|20|
marzipan|460|8|52|25|25|
chewing gum,gum|160|0|65|0.3|2|
popsicle,ice lolly,ice pop|80|0|20|0.1|75|
sorbet|125|0.5|31|0.2|65|150
frozen yogurt,froyo|125|3.5|22|3|100|175
gelato|190|4|24|8.5|100|
magnum,magnum ice cream|300|3.6|29|19|80|
ice cream cone,ice cream sundae,soft serve|215|4|31|8.5|140|
chocolate ice cream|216|3.8|28|11|65|133
cake,sponge cake,birthday cake|370|4.5|53|16|80|
chocolate cake|380|5|52|17|90|
carrot cake|410|4.5|47|23|90|
cheesecake|321|5.5|25.5|22.5|110|
apple pie|237|1.9|34|11|130|
pie,cherry pie,pumpkin pie|250|3|34|11.5|130|
apple crumble,crumble|225|2.2|34|9|150|
brownie|430|5|56|21|50|
muffin,blueberry muffin|377|5|52|17|110|
chocolate muffin|400|5.5|50|20|110|
cupcake|380|3.5|56|16|60|
doughnut,donut,berliner|420|5.5|49|22|60|
glazed donut|403|6|45|22|60|
cinnamon roll,cinnamon bun,kanelsnegl|375|6|50|17|90|
danish pastry,danish,wienerbrød|390|6.5|45|21|75|
pain au chocolat,chocolate croissant|420|7.5|46|23|70|
scone|360|7.5|49|15|60|
eclair,profiterole|262|6.4|24|15.7|60|
macaron|440|8|58|20|15|
macaroon,coconut macaroon|460|4|60|24|25|
shortbread,butter cookie,vaniljekrans|510|5.5|63|26|10|
chocolate chip cookie|488|5.1|65|23.5|16|
gingerbread,brunkage,pebernød|440|5|74|14|8|
oatmeal cookie|450|6.2|68.7|18|18|
tiramisu|290|5.5|28|17|130|
panna cotta|250|2.7|18|19|125|
creme brulee|300|4.5|20|23|120|
chocolate mousse,mousse|225|4|16|16|100|
pudding,chocolate pudding,vanilla pudding,custard|120|3|19|3.5|125|250
jello,jelly|62|1.2|14.2|0|120|240
trifle|165|2.5|22|7.5|170|
churro|400|4.5|43|23|30|
meringue|385|5|92|0.1|10|
flødebolle|430|4|62|18|25|
hindbærsnitte|430|4|65|17|70|
drømmekage|400|4.5|55|18|80|
cocoa powder,cocoa,cacao|228|19.6|57.9|13.7|5|86
cacao nib|600|13|34|46|10|
chocolate chip|479|4.2|64|27|15|170
icing,frosting|400|0.5|68|14.5|30|
date bar,larabar,nakd bar|400|9|50|18|40|
rice krispie treat|414|3.7|80|9|22|
caramel popcorn|431|3.8|79|12.8|30|37
buttered popcorn,microwave popcorn|530|8|55|31|40|11
cheese puff,cheeto|560|6|54|36|30|
pringle|530|5|53|34|30|
corn nut|446|8.5|72|15.6|28|
# Drinks
mineral water,tap water|0|0|0|0|250|240
macchiato,cortado|35|2.1|3|1.7|100|
iced coffee,iced latte|50|2.3|6.5|1.7|300|240
mocha,caffe mocha|75|3|10.5|2.6|300|240
frappuccino|95|1.4|16.5|2.7|350|240
caramel latte,vanilla latte,pumpkin spice latte|70|2.8|10.5|1.8|350|240
oat milk latte,oat latte,oat cappuccino|40|0.8|6|1.3|300|240
matcha latte,chai latte|60|2.5|8.5|1.9|300|240
matcha|3|0.3|0.4|0|250|240
milk tea,bubble tea,boba|75|0.6|15|1.5|500|240
iced tea,ice tea|28|0|7|0|330|240
tea with milk|11|0.5|0.7|0.6|250|240
kombucha|15|0|3.5|0|330|240
lemonade|42|0.1|10.5|0|250|248
elderflower,squash drink,cordial,saft,saftevand|38|0|9.5|0|250|248
tomato juice,vegetable juice|18|0.8|3.7|0.2|250|243
carrot juice|40|1|9.3|0.2|250|236
grape juice|60|0.4|14.8|0.1|250|253
cranberry juice|46|0.4|12|0.1|250|253
pineapple juice|53|0.4|12.9|0.1|250|250
grapefruit juice|39|0.5|9.2|0.1|250|247
fruit punch|47|0|12|0|250|248
smoothie juice|55|0.6|12.5|0.2|250|
coconut water|19|0.7|3.7|0.2|330|240
sport drink,gatorade,powerade|26|0|6.5|0|500|240
pepsi,dr pepper,root beer,ginger ale|42|0|10.6|0|330|248
tonic water,tonic|34|0|8.8|0|200|244
sprite zero,fanta zero,diet soda,sugar free soda,faxe kondi free|1|0|0.1|0|330|248
celsius,nocco,sugar free energy|3|0|0.3|0|330|248
cocio|72|3.6|10.5|1.6|400|240
non alcoholic beer,alcohol free beer|22|0.3|4.8|0|330|240
light beer|29|0.2|1.6|0|330|240
ipa,stout,guinness|52|0.6|4.5|0|330|240
cider,hard cider|50|0|5.5|0|330|240
champagne,prosecco,cava,sparkling wine|78|0.2|1.8|0|125|240
port wine,sherry|155|0.2|12|0|75|240
gløgg,mulled wine|115|0.3|14|0|200|240
vodka,gin,rum,whisky,whiskey,tequila,cognac,snaps,akvavit|231|0|0|0|40|240
liqueur,baileys|327|3|25|13|40|240
gin and tonic,gin tonic,vodka soda|75|0|5.5|0|200|240
mojito,cocktail,margarita|100|0|10|0|200|240
aperol spritz|85|0.1|10|0|200|240
bloody mary|50|0.5|3.3|0.1|250|240
pina colada|174|0.4|22.7|1.9|200|250
espresso martini|150|0.3|13|0.1|120|
`

export type FoodRef = {
  name: string; tokens: string[]
  kcal: number; p: number; c: number; f: number; piece: number; cup: number; can: number
}

const IE = /^(?:cookie|brownie|smoothie|pie|veggie|cheerio|calorie|quiche|brioche|ganache|barebell)s$/
export const singular = (w: string) =>
  w.length < 4 || w.endsWith('ss') ? w
  : IE.test(w) ? w.slice(0, -1)
  : w.endsWith('ies') ? w.slice(0, -3) + 'y'
  : /(?:oes|ches|shes|xes|sses)$/.test(w) ? w.slice(0, -2)
  : w.endsWith('s') ? w.slice(0, -1)
  : w

/** Accents are dropped, so "crème brûlée" and "creme brulee" are the same. */
export const tokenize = (s: string) =>
  (s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\bm\s*(?:&|and)\s*m'?s?\b/g, 'mms').match(/\p{L}+/gu) ?? []).filter((w) => w !== 'of').map(singular)

export const FOODS: FoodRef[] = TABLE.trim().split('\n').filter((r) => !r.startsWith('#')).flatMap((row) => {
  const [aliases, kcal, p, c, f, piece, cup, can] = row.split('|')
  return aliases.split(',').map((name) => ({
    name, tokens: tokenize(name),
    kcal: +kcal, p: +p, c: +c, f: +f, piece: +piece, cup: +cup || 240, can: +can || 330,
  }))
})

/** Names with "and" or "with" in them, so that "mac and cheese" isn't read as two foods. */
export const JOINED = new RegExp(
  `\\b(?:${FOODS.map((f) => f.name).filter((n) => / (?:and|with) /.test(n)).sort((a, b) => b.length - a.length).join('|')})`, 'gi')

/** Words that describe a food without changing which one it is. */
const PLAIN = new Set(tokenize(`fresh homemade home made organic plain grilled baked roasted roast boiled steamed cooked fried pan seared
  hot cold warm big small large medium little extra some my the a an of in on with and slice piece portion serving plate bowl
  chopped sliced diced whole leftover ripe frozen natural sweet crispy good nice`))

type Hit = { food: FoodRef; leftover: number; via?: string }

/** Most specific alias wins, then one in the same word order ("milk chocolate", "chocolate milk"). On a tie the later word wins: "chocolate milk drink" is about the noun. */
export function findFood(text: string, wide = false): Hit | null {
  const words = tokenize(text)
  let best: FoodRef | null = null
  let bestPos = -1
  let bestExact = false
  const line = ` ${words.join(' ')} `
  for (const food of FOODS) {
    if (best && food.tokens.length < best.tokens.length) continue
    const pos = food.tokens.map((t) => words.lastIndexOf(t))
    if (pos.includes(-1)) continue
    const last = Math.max(...pos)
    const exact = line.includes(` ${food.tokens.join(' ')} `)
    if (!best || food.tokens.length > best.tokens.length || (exact === bestExact ? last > bestPos : exact)) {
      best = food
      bestExact = exact
      bestPos = last
    }
  }
  const hit = best && { food: best, leftover: words.length - best.tokens.length }
  if (!wide) return hit
  // "cereal with milk" is a combination, not one USDA food.
  if (hit && /\bwith\b/i.test(text)) return hit
  const rest = hit ? words.filter((w) => !hit.food.tokens.includes(w) && !PLAIN.has(w)) : words
  return (rest.length ? findWide(words, !!hit) : null) ?? hit
}

/* ---------- the USDA list, for foods the table above doesn't have ---------- */

/** Words that are in USDA names but don't say what the food is. */
const VAGUE = new Set(tokenize('bar shell break mix spread fast food dinner lunch breakfast snack meal light home style type product water oil bottle box pack bag new old total extra special'))

type Wide = FoodRef & { head: string[] }
let wideFoods: Wide[] = []

export async function loadWide() {
  const { default: text } = await import('./usda.txt?raw')
  wideFoods = text.trim().split('\n').map((row) => {
    const [name, kcal, p, c, f, piece, cup] = row.split('|')
    return {
      name, tokens: tokenize(name), head: tokenize(name.split(',').slice(0, 2).join(' ')),
      kcal: +kcal, p: +p, c: +c, f: +f, piece: +piece, cup: +cup || 240, can: 330,
    }
  })
}

/** Every word must be in the USDA name, and one of them must name the food itself. */
function findWide(words: string[], strict: boolean): Hit | null {
  const want = words.filter((w) => !/^(?:a|an|the|of|my|some|with|and|in|fresh|homemade)$/.test(w))
  if (!want.some((w) => w.length > 2 && !VAGUE.has(w))) return null
  let best: Wide | null = null
  let score = Infinity
  for (const food of wideFoods) {
    if (!want.every((w) => food.tokens.includes(w))) continue
    const inHead = want.filter((w) => food.head.includes(w)).length
    if (!inHead || (strict && inHead < want.length)) continue
    // Fewer surplus words is a closer match; people log food as eaten, not raw or as dry mix.
    const s = (food.tokens.length - want.length) + (want.length - inHead) * 3 +
      (food.tokens[0] === want[0] || food.tokens[0] === want.at(-1) ? 0 : 2) +
      (['raw', 'dry', 'unprepared', 'mix', 'powder', 'dehydrated', 'uncooked'].some((w) => food.tokens.includes(w) && !want.includes(w)) ? 4 : 0)
    if (s < score) { best = food; score = s }
  }
  return best && { food: best, leftover: 0, via: best.name }
}
