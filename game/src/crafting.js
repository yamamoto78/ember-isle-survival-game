// Recipes and the inventory: what gathering buys, and what building costs.
export const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Berry',
  meat: 'Meat',
};

export const RECIPES = {
  campfire: {
    label: 'Campfire',
    key: 'B',
    cost: { wood: 5, stone: 3 },
    hint: 'Light and warmth — wolves keep their distance',
  },
  shelter: {
    label: 'Shelter',
    key: 'N',
    cost: { wood: 8, stone: 4 },
    hint: 'Rest inside to slowly heal',
  },
};

export function canAfford(inv, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((inv[item] || 0) < n) return false;
  }
  return true;
}

export function payCost(inv, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    inv[item] -= n;
  }
}

export function addItem(inv, item, n) {
  inv[item] = (inv[item] || 0) + n;
}

export function missingItems(inv, recipe) {
  const missing = [];
  for (const [item, n] of Object.entries(recipe.cost)) {
    const have = inv[item] || 0;
    if (have < n) missing.push(`${ITEM_NAMES[item]} ${have}/${n}`);
  }
  return missing;
}
