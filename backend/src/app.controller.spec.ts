import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  const mockAppService = {
    getStatus: jest.fn().mockReturnValue({
      status: 'ok',
      service: 'dss-textiles-backend',
      timestamp: new Date().toISOString(),
      connections: {
        supabase: 'connected',
        redis: 'connected',
      },
    }),
  };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: mockAppService,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return health status', () => {
      // The mock returns a plain object, unlike the real async service.
      const result = appController.getHealth() as any;
      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('service', 'dss-textiles-backend');
      expect(result.connections.supabase).toBe('connected');
    });
  });
});
