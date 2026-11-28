import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';

describe('DSS Textiles E2E API Suite', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('Health Check Endpoint', () => {
    it('/api/v1/health (GET)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200);

      expect(res.body).toHaveProperty('status', 'operational');
      expect(res.body).toHaveProperty('brand', 'DSS Textiles');
      expect(res.body).toHaveProperty('services');
    });
  });

  describe('Catalog & Discovery Endpoints', () => {
    it('/api/v1/catalog/products (GET)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/catalog/products?limit=5')
        .expect(200);

      expect(res.body).toHaveProperty('data');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body).toHaveProperty('pagination');
      expect(res.body.pagination).toHaveProperty('total');
    });

    it('/api/v1/catalog/categories (GET)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/catalog/categories')
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('Merchandising / CMS Endpoints', () => {
    it('/api/v1/cms/homepage (GET)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cms/homepage')
        .expect(200);

      expect(res.body).toHaveProperty('sections');
      expect(Array.isArray(res.body.sections)).toBe(true);
    });
  });

  describe('Admin Auth Security', () => {
    it('/api/v1/admin/login (POST) should reject invalid credentials with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/admin/login')
        .send({ email: 'fake@dsstextiles.store', password: 'WrongPassword!' })
        .expect(401);
    });
  });
});
