/**
 * aliases | kcal | protein | carbs | fat | grams per piece | grams per cup
 * Macros are typical values per 100 g (or 100 ml). Grains and meat are cooked unless named dry or raw.
 */
const TABLE = `
milk,whole milk|64|3.3|4.8|3.6|250|240
skim milk,skimmed milk,fat free milk|35|3.4|5|0.1|250|240
low fat milk,semi skimmed milk|47|3.4|4.9|1.5|250|240
oat milk|46|1|6.7|1.5|250|240
almond milk|15|0.5|0.3|1.2|250|240
soy milk|40|3.3|1.8|1.9|250|240
chocolate milk|77|3.4|10.5|2.2|250|240
egg,boiled egg,fried egg,scrambled egg|143|12.6|0.7|9.5|55|220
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
tuna|116|26|0|0.8|110|
cod,white fish,fish|105|23|0|0.9|150|
shrimp,prawn|99|24|0.2|0.3|12|
tofu|144|15|3|9|120|250
tempeh|192|20|8|11|100|
lentil|116|9|20|0.4|200|200
chickpea|164|8.9|27|2.6|160|165
black bean,kidney bean,bean|130|8.7|23|0.5|130|172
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
`

export type FoodRef = {
  name: string; tokens: string[]
  kcal: number; p: number; c: number; f: number; piece: number; cup: number
}

export const singular = (w: string) =>
  w.length < 4 || w.endsWith('ss') ? w
  : w.endsWith('ies') ? w.slice(0, -3) + 'y'
  : w.endsWith('oes') ? w.slice(0, -2)
  : w.endsWith('s') ? w.slice(0, -1)
  : w

export const tokenize = (s: string) => (s.toLowerCase().match(/[\p{L}]+/gu) ?? []).map(singular)

const FOODS: FoodRef[] = TABLE.trim().split('\n').flatMap((row) => {
  const [aliases, kcal, p, c, f, piece, cup] = row.split('|')
  return aliases.split(',').map((name) => ({
    name, tokens: tokenize(name),
    kcal: +kcal, p: +p, c: +c, f: +f, piece: +piece, cup: +cup || 240,
  }))
})

/** Most specific alias wins. On a tie the later word wins: "chocolate milk drink" is about the noun. */
export function findFood(text: string): { food: FoodRef; leftover: number } | null {
  const words = tokenize(text)
  let best: FoodRef | null = null
  let bestPos = -1
  for (const food of FOODS) {
    const pos = food.tokens.map((t) => words.lastIndexOf(t))
    if (pos.includes(-1)) continue
    const last = Math.max(...pos)
    if (!best || food.tokens.length > best.tokens.length ||
        (food.tokens.length === best.tokens.length && last > bestPos)) {
      best = food
      bestPos = last
    }
  }
  return best && { food: best, leftover: words.length - best.tokens.length }
}
