import { HomeStudioService } from './home-studio.service';

describe('HomeStudioService.sanitize', () => {
  it('keeps plain settings', () => {
    const cfg = { order: ['weaves', 'occasions'], hidden: ['walkthrough'], sections: { weaves: { title: 'Our weaves', items: [{ name: 'Silk', image: '/assets/home/weave-kanchipuram.webp' }] } } };
    expect(HomeStudioService.sanitize(cfg)).toEqual(cfg);
  });

  it('drops unsafe image URLs and prototype keys', () => {
    const out = HomeStudioService.sanitize(JSON.parse('{"sections":{"x":{"image":"javascript:alert(1)"}},"__proto__":{"polluted":true}}'));
    expect(out.sections.x.image).toBe('');
    expect(Object.prototype.hasOwnProperty.call(out, '__proto__')).toBe(false);
    expect(({} as any).polluted).toBeUndefined();
  });

  it('bounds string length, array size and nesting depth', () => {
    const out = HomeStudioService.sanitize({ text: 'a'.repeat(5000), list: Array.from({ length: 100 }, (_, i) => i) });
    expect(out.text).toHaveLength(2000);
    expect(out.list).toHaveLength(60);
    let deep: any = { v: 1 };
    for (let i = 0; i < 12; i++) deep = { n: deep };
    expect(JSON.stringify(HomeStudioService.sanitize(deep))).not.toContain('"v":1');
  });
});
