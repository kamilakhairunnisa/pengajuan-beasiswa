class InMemoryPengajuanRepository {
  constructor() {
    this.items = [];
  }

  findByNim(nim) {
    return this.items.find((item) => item.nim === nim);
  }

  save(data) {
    const item = { id: this.items.length + 1, ...data };
    this.items.push(item);
    return item;
  }
}

module.exports = { InMemoryPengajuanRepository };
