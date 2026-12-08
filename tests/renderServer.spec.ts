import supertest from 'supertest';

import {ConfigService} from 'app/config';
import {renderServer} from 'app/renderServer';
import {RenderData} from 'app/types';

function readPngSize(png: Buffer) {
  return {width: png.readUInt32BE(16), height: png.readUInt32BE(20)};
}

describe('renderServer', () => {
  describe('POST /render', () => {
    const config = new ConfigService('./example');
    config.setVersion('1.0-test');
    config.setRenderStyle('dayChart', {
      key: 'dayChart',
      height: 250,
      width: 400,
      getOption: (series: any) => ({
        xAxis: {
          type: 'category',
          data: ['Fri', 'Sat', 'Sun'],
          axisLabel: {fontFamily: 'Verdana'},
        },
        yAxis: {
          type: 'value',
          axisLabel: {fontFamily: 'Verdana'},
        },
        series,
      }),
    });

    it('responds with a chart', async () => {
      const renderData: RenderData = {
        requestId: 'some-id',
        style: 'dayChart',
        data: {
          type: 'line',
          data: [0, 5, 30],
        },
      };

      const app = renderServer(config);
      const resp = await supertest(app).post('/render').send(renderData);

      expect(resp.status).toBe(200);
      expect(resp.body).toMatchImageSnapshot();
      expect(resp.headers['x-config-version']).toBe('1.0-test');
    });

    it('allows override of height/width', async () => {
      const renderData: RenderData = {
        requestId: 'some-id',
        style: 'dayChart',
        height: 200,
        width: 600,
        data: {
          type: 'line',
          data: [0, 5, 30],
        },
      };

      const app = renderServer(config);
      const resp = await supertest(app).post('/render').send(renderData);

      expect(resp.status).toBe(200);
      expect(resp.body).toMatchImageSnapshot();
    });

    it('draws the image at the device pixel ratio of the style', async () => {
      const sharpConfig = new ConfigService('./example');

      sharpConfig.setVersion('1.0-test');
      sharpConfig.setRenderStyle('dayChart', {
        ...config.getConfig('dayChart')!,
        devicePixelRatio: 2,
      });

      const renderData: RenderData = {
        requestId: 'some-id',
        style: 'dayChart',
        data: {
          type: 'line',
          data: [0, 5, 30],
        },
      };

      const app = renderServer(sharpConfig);
      const resp = await supertest(app).post('/render').send(renderData);

      expect(resp.status).toBe(200);
      expect(readPngSize(resp.body)).toEqual({width: 800, height: 500});
      expect(resp.body).toMatchImageSnapshot();
    });

    it('Validates chart requests', async () => {
      const renderData: RenderData = {
        requestId: 'some-id',
        style: 'invalid-style',
        data: {
          type: 'line',
          data: [0, 5, 30],
        },
      };

      const app = renderServer(config);
      const resp = await supertest(app).post('/render').send(renderData);

      expect(resp.status).toBe(400);
      expect(resp.text).toBe('"style" must be [dayChart]');
    });
  });

  describe('GET /api/chartcuterie/healthcheck/live', () => {
    it('Responds 200 OK when configured', async () => {
      const config = new ConfigService('./example');
      config.setVersion('1.0-test');

      const app = renderServer(config);
      const resp = await supertest(app).get('/api/chartcuterie/healthcheck/live').send();

      expect(resp.status).toBe(200);
      expect(resp.text).toBe('OK');
    });

    it("503's before the config is loaded", async () => {
      const config = new ConfigService('/api/chartcuterie/healthcheck/ready');

      const app = renderServer(config);
      const resp = await supertest(app).get('/api/chartcuterie/healthcheck/ready').send();

      expect(resp.status).toBe(503);
      expect(resp.text).toBe('NOT CONFIGURED');
    });
  });
});
