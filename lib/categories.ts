import { Banknote, Fuel, Pill, Scissors, ShoppingBasket, Stethoscope, Utensils, Wrench, type LucideIcon } from "lucide-react";

export type Category = { id: string; label: string; icon: LucideIcon };

export const categories: Category[] = [
  { id: "pharmacy", label: "Pharmacy", icon: Pill },
  { id: "doctor", label: "Doctor", icon: Stethoscope },
  { id: "groceries", label: "Groceries", icon: ShoppingBasket },
  { id: "restaurant", label: "Restaurant", icon: Utensils },
  { id: "repair", label: "Repair", icon: Wrench },
  { id: "salon", label: "Salon", icon: Scissors },
  { id: "atm", label: "ATM", icon: Banknote },
  { id: "petrol", label: "Petrol", icon: Fuel },
];

export const exampleNeeds = ["I need medicine", "Somewhere quiet to work", "My bike has a flat tyre"];
