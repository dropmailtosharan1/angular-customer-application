export interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly goods: string;
  readonly amountInCents: number;
  readonly status: 'Processing' | 'In transit' | 'Delivered';
}
 
export interface NewCustomer {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly address: string;
  readonly city: string;
  readonly state: string;
  readonly latitude: number;
  readonly longitude: number;
}
 
export interface Customer extends NewCustomer {
  readonly id: string;
  readonly orders: readonly Order[];
}
 
export interface CustomerData {
  readonly customers: readonly Customer[];
}
 
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
 
export function isNewCustomer(value: unknown): value is NewCustomer {
  if (!isRecord(value)) {
    return false;
  }
  return ['firstName', 'lastName', 'email', 'address', 'city', 'state'].every((key) => {
    const field = value[key];
    const limit = key === 'address' ? 160 : key === 'email' ? 254 : 80;
    return typeof field === 'string' && field.trim().length > 0 && field.length <= limit;
  }) && typeof value['email'] === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value['email'])
    && typeof value['latitude'] === 'number' && Number.isFinite(value['latitude'])
    && value['latitude'] >= -90 && value['latitude'] <= 90
    && typeof value['longitude'] === 'number' && Number.isFinite(value['longitude'])
    && value['longitude'] >= -180 && value['longitude'] <= 180;
}
 
function isOrder(value: unknown): value is Order {
  return isRecord(value) && typeof value['id'] === 'string'
    && typeof value['customerId'] === 'string' && typeof value['goods'] === 'string'
    && typeof value['amountInCents'] === 'number' && Number.isSafeInteger(value['amountInCents'])
    && value['amountInCents'] >= 0
    && (value['status'] === 'Processing' || value['status'] === 'In transit'
      || value['status'] === 'Delivered');
}
 
export function isCustomerData(value: unknown): value is CustomerData {
  if (!isRecord(value) || !Array.isArray(value['customers'])) {
    return false;
  }
  const ids = new Set<string>();
  const orderIds = new Set<string>();
  return value['customers'].every((customer: unknown) => {
    if (!isRecord(customer) || !isNewCustomer(customer) || typeof customer['id'] !== 'string'
      || ids.has(customer['id']) || !Array.isArray(customer['orders'])) {
      return false;
    }
    ids.add(customer['id']);
    return customer['orders'].every((order: unknown) => {
      if (!isOrder(order) || order.customerId !== customer['id'] || orderIds.has(order.id)) {
        return false;
      }
      orderIds.add(order.id);
      return true;
    });
  });
}
 
export function orderTotalInCents(customer: Customer): number {
  return customer.orders.reduce((total, order) => total + order.amountInCents, 0);
}
 