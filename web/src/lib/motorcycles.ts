export type Motorcycle = {
  slug: string;
  name: string;
  brand: string;
  category: string;
  year: number;
  pricePhp: number;
  engine: string;
  condition: "New" | "Pre-owned";
  mileage: string;
  color: string;
  availability: string;
  badge: string;
  image: string;
  imageAlt: string;
  description: string;
};

export const motorcycles: Motorcycle[] = [
  {
    slug: "triumph-bonneville-t120",
    name: "Bonneville T120",
    brand: "Triumph",
    category: "Roadster",
    year: 2025,
    pricePhp: 839000,
    engine: "1200 cc",
    condition: "New",
    mileage: "Brand new",
    color: "Jet Black",
    availability: "Sample inventory",
    badge: "Just arrived",
    image: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=85",
    imageAlt: "Classic black motorcycle parked outdoors",
    description: "A classic-inspired roadster for unhurried rides and everyday escapes. Confirm local specification, color, price, and availability with the dealership.",
  },
  {
    slug: "kawasaki-ninja-650",
    name: "Ninja 650",
    brand: "Kawasaki",
    category: "Sport",
    year: 2025,
    pricePhp: 539000,
    engine: "649 cc",
    condition: "New",
    mileage: "Brand new",
    color: "Lime Green",
    availability: "Sample inventory",
    badge: "Sample listing",
    image: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1200&q=85",
    imageAlt: "Sport motorcycle photographed from the side",
    description: "A versatile sport-style motorcycle for commuting and weekend rides. Confirm local specification, color, price, and availability with the dealership.",
  },
  {
    slug: "bmw-r-1300-gs",
    name: "R 1300 GS",
    brand: "BMW Motorrad",
    category: "Adventure",
    year: 2024,
    pricePhp: 1245000,
    engine: "1300 cc",
    condition: "Pre-owned",
    mileage: "1,240 mi",
    color: "Racing Blue",
    availability: "Sample inventory",
    badge: "Low mileage",
    image: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=85",
    imageAlt: "Adventure motorcycle ready for a ride",
    description: "An adventure motorcycle shown here as an illustrative pre-owned listing. Confirm its history, condition, mileage, local specification, price, and availability before purchase.",
  },
  {
    slug: "royal-enfield-classic-350",
    name: "Classic 350",
    brand: "Royal Enfield",
    category: "Cruiser",
    year: 2025,
    pricePhp: 239000,
    engine: "349 cc",
    condition: "New",
    mileage: "Brand new",
    color: "Emerald",
    availability: "Sample inventory",
    badge: "Sample listing",
    image: "https://images.unsplash.com/photo-1449426468159-d96dbf08f19f?auto=format&fit=crop&w=1200&q=85",
    imageAlt: "Vintage-inspired motorcycle on a country road",
    description: "A retro-styled motorcycle for relaxed city rides and scenic detours. Confirm local specification, color, price, and availability with the dealership.",
  },
  {
    slug: "yamaha-mt-07",
    name: "MT-07",
    brand: "Yamaha",
    category: "Roadster",
    year: 2025,
    pricePhp: 489000,
    engine: "689 cc",
    condition: "New",
    mileage: "Brand new",
    color: "Storm Fluo",
    availability: "Sample inventory",
    badge: "Sample listing",
    image: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1200&q=85",
    imageAlt: "Modern roadster motorcycle in a studio setting",
    description: "A modern naked roadster for riders who like a direct, upright feel. Confirm local specification, color, price, and availability with the dealership.",
  },
  {
    slug: "honda-rebel-500",
    name: "Rebel 500",
    brand: "Honda",
    category: "Cruiser",
    year: 2024,
    pricePhp: 399000,
    engine: "471 cc",
    condition: "Pre-owned",
    mileage: "860 mi",
    color: "Matte Gunpowder",
    availability: "Sample inventory",
    badge: "Pre-owned sample",
    image: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1200&q=85",
    imageAlt: "Dark cruiser motorcycle at golden hour",
    description: "A low-slung cruiser shown as an illustrative pre-owned listing. Confirm its history, condition, mileage, local specification, price, and availability before purchase.",
  },
];

export const demoBranches = [
  {
    id: "north-demo",
    name: "North showroom (sample)",
    city: "Branch city to be configured",
    region: "North",
    address: "Replace with your actual branch address",
    hours: "Add branch operating hours",
    phone: "Add branch phone number",
    mapUrl: "",
  },
  {
    id: "metro-demo",
    name: "Metro showroom (sample)",
    city: "Branch city to be configured",
    region: "Metro Manila",
    address: "Replace with your actual branch address",
    hours: "Add branch operating hours",
    phone: "Add branch phone number",
    mapUrl: "",
  },
  {
    id: "south-demo",
    name: "South showroom (sample)",
    city: "Branch city to be configured",
    region: "South",
    address: "Replace with your actual branch address",
    hours: "Add branch operating hours",
    phone: "Add branch phone number",
    mapUrl: "",
  },
];

export const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

export function findMotorcycle(slug: string) {
  return motorcycles.find((motorcycle) => motorcycle.slug === slug);
}