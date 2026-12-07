import type { ContactType, OrderKind, OrderStatus, Product } from '../api';

// Purchase orders and sales orders share the same pages (Orders, OrderEditor,
// OrderView). Everything that differs between them lives here.
export interface KindConfig {
  api: string; // API path
  base: string; // page path
  title: string;
  plural: string;
  contactType: ContactType;
  contactLabel: string;
  priceLabel: string;
  defaultPrice: (p: Product) => number;
  statuses: OrderStatus[];
  usesSettingsTax: boolean; // sales use the company tax rate by default; purchases start at 0
}

export const KINDS: Record<OrderKind, KindConfig> = {
  purchase: {
    api: '/purchase-orders',
    base: '/purchases',
    title: 'Purchase Order',
    plural: 'Purchase Orders',
    contactType: 'supplier',
    contactLabel: 'Supplier',
    priceLabel: 'Unit cost',
    defaultPrice: (p) => p.cost,
    statuses: ['draft', 'ordered', 'received', 'cancelled'],
    usesSettingsTax: false,
  },
  sales: {
    api: '/sales-orders',
    base: '/sales',
    title: 'Sales Order',
    plural: 'Sales Orders',
    contactType: 'customer',
    contactLabel: 'Customer',
    priceLabel: 'Unit price',
    defaultPrice: (p) => p.price,
    statuses: ['draft', 'confirmed', 'delivered', 'cancelled'],
    usesSettingsTax: true,
  },
};
