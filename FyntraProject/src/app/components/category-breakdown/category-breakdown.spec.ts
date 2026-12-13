import { TestBed } from '@angular/core/testing';
import { CategoryBreakdown } from './category-breakdown';
describe('CategoryBreakdown', () => {
  it('aggregates subcategories, includes unclassified and excludes cancelled', async () => {
    const fixture = TestBed.createComponent(CategoryBreakdown);
    fixture.componentRef.setInput('categories', [
      { id: 'parent', name: 'Home', color: '#477967', parentId: null, archived: false },
      { id: 'child', name: 'Internet', color: '#ffffff', parentId: 'parent', archived: false },
    ]);
    fixture.componentRef.setInput('expenses', [
      { id: 'a', plannedAmountCents: 10000, categoryId: 'child', status: 'pending' },
      { id: 'b', plannedAmountCents: 20000, categoryId: null, status: 'completed' },
      { id: 'c', plannedAmountCents: 50000, categoryId: 'child', status: 'cancelled' },
    ]);
    await fixture.whenStable();
    expect(fixture.componentInstance.total()).toBe(300);
    expect(fixture.componentInstance.groups()[0].name).toBe('Home');
    expect(fixture.componentInstance.groups()).toHaveLength(2);
  });
});
