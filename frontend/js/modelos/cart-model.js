export class CartModel {
  constructor() {
    this.items = new Map();
  }

  add(product, quantity = 1) {
    const normalized = this.#quantity(quantity);
    const id = Number(product.id_producto);
    const current = this.items.get(id);
    this.items.set(id, {
      product,
      quantity: (current?.quantity || 0) + normalized,
    });
    return this.snapshot();
  }

  setQuantity(productId, quantity) {
    const id = Number(productId);
    if (!this.items.has(id)) return this.snapshot();
    const normalized = Number(quantity);
    if (!Number.isInteger(normalized) || normalized <= 0) {
      this.items.delete(id);
    } else {
      this.items.get(id).quantity = normalized;
    }
    return this.snapshot();
  }

  increment(productId) {
    const item = this.items.get(Number(productId));
    if (item) item.quantity += 1;
    return this.snapshot();
  }

  decrement(productId) {
    const item = this.items.get(Number(productId));
    if (!item) return this.snapshot();
    return this.setQuantity(productId, item.quantity - 1);
  }

  remove(productId) {
    this.items.delete(Number(productId));
    return this.snapshot();
  }

  clear() {
    this.items.clear();
  }

  snapshot() {
    return [...this.items.values()].map(({ product, quantity }) => ({
      product,
      quantity,
      subtotal: Number(product.precio) * quantity,
    }));
  }

  details() {
    return this.snapshot().map(({ product, quantity }) => ({
      id_producto: Number(product.id_producto),
      cantidad: quantity,
    }));
  }

  total() {
    return this.snapshot().reduce((sum, item) => sum + item.subtotal, 0);
  }

  get size() {
    return this.items.size;
  }

  #quantity(value) {
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new TypeError("La cantidad debe ser un entero positivo.");
    }
    return quantity;
  }
}
