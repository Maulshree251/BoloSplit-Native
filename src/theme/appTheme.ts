import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Splitwise-inspired dark-first theme tokens matching BoloSplit iOS AppTheme.
 */
export const AppTheme = {
  colors: {
    background: '#000000',
    surface: '#1C1C1E',
    surfaceElevated: '#242426',
    surfaceSubtle: 'rgba(142, 142, 147, 0.14)',
    border: 'rgba(255, 255, 255, 0.08)',
    textPrimary: '#FFFFFF',
    textSecondary: '#98989F',
    textTertiary: '#636366',

    brand: '#14B8A6',
    brandAccent: '#0FAD94',
    owedPositive: '#1CA673', // Splitwise green
    owedNegative: '#E65C3D', // Splitwise coral-orange
    settledNeutral: '#8E8E93',
    warning: '#FF9F0A',
    danger: '#FF453A',
  },

  gradients: {
    brand: ['#14B8A6', '#0FAD94'] as const,
    danger: ['#EB3B26', '#E65C3D'] as const,
    voiceCore: ['#14B8A6', '#14BDAD', '#22D3EE'] as const,
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
  },

  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    pill: 999,
  },

  avatarPalette: [
    '#14B8A6',
    '#248FC7',
    '#5C73D9',
    '#1CA673',
    '#D17038',
    '#9E61C7',
  ] as const,
} as const;

export const EXPENSE_CATEGORIES = [
  'general',
  'food',
  'fuel',
  'groceries',
  'travel',
  'shopping',
  'bills',
  'entertainment',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface CategoryVisual {
  icon: IoniconName;
  color: string;
}

const CATEGORY_MAP: { keys: string[]; visual: CategoryVisual }[] = [
  {
    keys: ['food', 'dining', 'dinner', 'lunch', 'coffee', 'chai', 'breakfast', 'snacks'],
    visual: { icon: 'restaurant', color: '#FF9F0A' },
  },
  {
    keys: ['fuel', 'petrol', 'diesel', 'gas'],
    visual: { icon: 'flame', color: '#5E5CE6' },
  },
  {
    keys: ['travel', 'cab', 'uber', 'ola', 'transport', 'flight', 'train', 'auto'],
    visual: { icon: 'car', color: '#0A84FF' },
  },
  {
    keys: ['groceries', 'grocery', 'milk', 'vegetables'],
    visual: { icon: 'cart', color: AppTheme.colors.owedPositive },
  },
  {
    keys: ['shopping', 'clothes', 'amazon', 'flipkart'],
    visual: { icon: 'bag', color: '#FF375F' },
  },
  {
    keys: ['rent', 'utilities', 'bills', 'electricity', 'wifi', 'internet'],
    visual: { icon: 'home', color: '#BF5AF2' },
  },
  {
    keys: ['entertainment', 'movies', 'netflix', 'party'],
    visual: { icon: 'ticket', color: '#66D4CF' },
  },
];

/** Returns semantic color for positive, negative, or zero balances. */
export function getBalanceColor(amount: number): string {
  if (amount > 0) return AppTheme.colors.owedPositive;
  if (amount < 0) return AppTheme.colors.owedNegative;
  return AppTheme.colors.settledNeutral;
}

/** Maps a backend expense category string to an Ionicon name and tint color. */
export function getCategoryVisual(category?: string | null): CategoryVisual {
  const normalized = (category ?? '').trim().toLowerCase();
  for (const entry of CATEGORY_MAP) {
    if (entry.keys.includes(normalized)) {
      return entry.visual;
    }
  }
  return { icon: 'cash', color: AppTheme.colors.brand };
}

/** Capitalizes an expense category label cleanly. */
export function formatCategoryLabel(category?: string | null): string {
  const clean = (category ?? 'general').trim() || 'general';
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

/** Builds FilterChipStrip-compatible category options with icons and colors. */
export function getCategoryChipOptions(): {
  id: string;
  label: string;
  icon: IoniconName;
  iconColor: string;
}[] {
  return EXPENSE_CATEGORIES.map((cat) => {
    const vis = getCategoryVisual(cat);
    return {
      id: cat,
      label: formatCategoryLabel(cat),
      icon: vis.icon,
      iconColor: vis.color,
    };
  });
}

/** Deterministic avatar color matching iOS AppTheme.avatarColor(for:). */
export function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % AppTheme.avatarPalette.length;
  return AppTheme.avatarPalette[index];
}

/** Helper to append alpha opacity to a 6-digit hex color token. */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
