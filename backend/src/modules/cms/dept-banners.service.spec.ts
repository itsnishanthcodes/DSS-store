import { DeptBannersService } from './dept-banners.service';

describe('DeptBannersService.sanitize', () => {
  it('keeps two safe URLs per department', () => {
    const cfg = {
      men: ['https://x.supabase.co/storage/v1/object/public/banners/dss_1_ab.webp', '/assets/home/walk-shirt.webp'],
      women: ['', 'https://cdn.example.com/a.webp'],
      kids: ['/assets/home/door-kids.webp', ''],
    };
    expect(DeptBannersService.sanitize(cfg)).toEqual(cfg);
  });

  it('fills missing departments and slots with empty strings', () => {
    expect(DeptBannersService.sanitize({ men: ['/a.webp'] })).toEqual({ men: ['/a.webp', ''], women: ['', ''], kids: ['', ''] });
    expect(DeptBannersService.sanitize(null)).toEqual(DeptBannersService.empty());
  });

  it('drops unsafe URLs, extra slots and unknown keys', () => {
    const out = DeptBannersService.sanitize({
      men: ['javascript:alert(1)', '//evil.example/x.png', '/third.webp'],
      women: [42, 'data:image/png;base64,AAAA'],
      kids: ['https://ok.example/a b.webp', '/ok.webp'],
      extra: ['/x.webp', '/y.webp'],
    });
    expect(out).toEqual({ men: ['', ''], women: ['', ''], kids: ['', '/ok.webp'] });
  });
});
