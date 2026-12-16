export type Product = {
  id: string;
  name: string;
  size: string;
  price: number; // GBP, current price
  was?: number; // set when on Rollback
  unit: string; // unit price label
  category: string;
  emoji: string;
  tint: string; // tailwind bg class for the image tile
  rating: number;
  reviews: number;
  life?: string; // freshness badge
};

export const products: Product[] = [
  { id: "p1", name: "ASDA British Semi Skimmed Milk", size: "4 pints", price: 1.65, unit: "(41p/pint)", category: "Dairy", emoji: "🥛", tint: "bg-sky-50", rating: 4.6, reviews: 812, life: "Life 5d+" },
  { id: "p2", name: "ASDA Large Free Range Eggs", size: "12 pack", price: 2.85, was: 3.1, unit: "(24p/each)", category: "Dairy", emoji: "🥚", tint: "bg-amber-50", rating: 4.7, reviews: 530, life: "Life 14d+" },
  { id: "p3", name: "Exceptional by ASDA Mature Cheddar", size: "350g", price: 3.5, unit: "(£10.00/kg)", category: "Dairy", emoji: "🧀", tint: "bg-yellow-50", rating: 4.5, reviews: 96, life: "Life 20d+" },
  { id: "p4", name: "ASDA Bananas", size: "5 pack", price: 0.85, unit: "(17p/each)", category: "Fresh", emoji: "🍌", tint: "bg-yellow-50", rating: 4.2, reviews: 1204, life: "Life 3d+" },
  { id: "p5", name: "ASDA Gala Apples", size: "6 pack", price: 1.7, unit: "(28p/each)", category: "Fresh", emoji: "🍎", tint: "bg-red-50", rating: 4.4, reviews: 388, life: "Life 7d+" },
  { id: "p6", name: "ASDA British Chicken Breast Fillets", size: "650g", price: 4.75, was: 5.25, unit: "(£7.31/kg)", category: "Fresh", emoji: "🍗", tint: "bg-orange-50", rating: 4.3, reviews: 641, life: "Life 4d+" },
  { id: "p7", name: "ASDA Bakery Sourdough Loaf", size: "400g", price: 1.9, unit: "(48p/100g)", category: "Bakery", emoji: "🍞", tint: "bg-amber-50", rating: 4.5, reviews: 221, life: "Life 3d+" },
  { id: "p8", name: "ASDA Chocolate Croissants", size: "4 pack", price: 1.5, was: 1.8, unit: "(38p/each)", category: "Bakery", emoji: "🥐", tint: "bg-orange-50", rating: 4.6, reviews: 175, life: "Life 3d+" },
  { id: "p9", name: "ASDA Spaghetti", size: "500g", price: 0.7, unit: "(14p/100g)", category: "Cupboard", emoji: "🍝", tint: "bg-yellow-50", rating: 4.6, reviews: 902 },
  { id: "p10", name: "ASDA Smart Price Baked Beans", size: "420g", price: 0.35, unit: "(8p/100g)", category: "Cupboard", emoji: "🥫", tint: "bg-rose-50", rating: 4.1, reviews: 1530 },
  { id: "p11", name: "ASDA Orange Juice", size: "1 litre", price: 1.4, was: 1.75, unit: "(£1.40/litre)", category: "Drinks", emoji: "🧃", tint: "bg-orange-50", rating: 4.4, reviews: 310 },
  { id: "p12", name: "ASDA Chosen by You Tea Bags", size: "240 pack", price: 3.25, was: 3.75, unit: "(1p/each)", category: "Drinks", emoji: "🍵", tint: "bg-emerald-50", rating: 4.8, reviews: 1067 },
  { id: "p13", name: "Exceptional by ASDA Rioja Reserva", size: "75cl", price: 9.5, unit: "(£12.67/litre)", category: "Wine", emoji: "🍷", tint: "bg-rose-50", rating: 4.6, reviews: 142 },
  { id: "p14", name: "ASDA Extra Special Prosecco", size: "75cl", price: 8.0, was: 9.0, unit: "(£10.67/litre)", category: "Wine", emoji: "🍾", tint: "bg-yellow-50", rating: 4.5, reviews: 388 },
  { id: "p15", name: "Exceptional by ASDA Champagne Brut", size: "75cl", price: 22.0, was: 25.0, unit: "(£29.33/litre)", category: "Wine", emoji: "🥂", tint: "bg-amber-50", rating: 4.7, reviews: 96 },
  { id: "p16", name: "Moet & Chandon Imperial Champagne", size: "75cl", price: 34.0, unit: "(£45.33/litre)", category: "Wine", emoji: "🍾", tint: "bg-yellow-50", rating: 4.8, reviews: 211 },
  { id: "p17", name: "Exceptional by ASDA Bordeaux Grand Cru", size: "75cl", price: 28.0, unit: "(£37.33/litre)", category: "Wine", emoji: "🍷", tint: "bg-red-50", rating: 4.7, reviews: 54 }
];

export const categories = ["All", ...Array.from(new Set(products.map((p) => p.category)))];

export const byId = (id: string) => products.find((p) => p.id === id);

export const gbp = (n: number) => `£${n.toFixed(2)}`;
