import {ValidationError} from 'joi';
import {runInNewContext} from 'node:vm';

import {ConfigService} from 'app/config';
import {RenderDescriptor} from 'app/types';
import {validateConfig, validateRenderData} from 'app/validate';

describe('validate', () => {
  const exampleStyle: RenderDescriptor = {
    key: 'example',
    height: 100,
    width: 100,
    devicePixelRatio: 2,
    getOption: (series: any) => ({series}),
  };

  const validConfig = {
    version: 'abc',
    renderConfig: new Map([['example', exampleStyle]]),
  };

  it('validates renderer configuration objects', () => {
    const [config1, error1] = validateConfig(validConfig);
    expect(config1).toEqual(validConfig);
    expect(error1).toBeUndefined();

    const invalid = {
      version: 'abc',
      renderConfig: new Map([
        [
          'example',
          {
            height: '100',
            width: 100,
            getOption: (series: any) => ({series}),
          },
        ],
      ]),
    };

    const [, error2] = validateConfig(invalid);
    expect(error2).toBeInstanceOf(ValidationError);
  });

  it('rejects a non-integer devicePixelRatio', () => {
    const invalidConfig = {
      version: 'abc',
      renderConfig: new Map([['example', {...exampleStyle, devicePixelRatio: 1.5}]]),
    };

    const [, error] = validateConfig(invalidConfig);

    expect(error).toBeInstanceOf(ValidationError);

    expect(error?.details[0].type).toBe('number.integer');

    expect(error?.details[0].path).toEqual([
      'renderConfig',
      'example',
      'devicePixelRatio',
    ]);
  });

  it('validates the styles of a render config Map built in another context', () => {
    const renderConfig = runInNewContext(`
      new Map([
        ['example', {
          key: 'example',
          height: 100,
          width: 100,
          devicePixelRatio: -1,
          getOption: series => ({series}),
        }],
      ]);
    `);

    const [, error] = validateConfig({version: 'abc', renderConfig});

    expect(renderConfig).not.toBeInstanceOf(Map);

    expect(error?.details[0].type).toBe('number.min');

    expect(error?.details[0].path).toEqual([
      'renderConfig',
      'example',
      'devicePixelRatio',
    ]);
  });

  it('validates render data', () => {
    const config = new ConfigService('./example.js');
    config.setRenderStyle('example', exampleStyle);

    const validData = {
      requestId: 'anything',
      style: 'example',
      data: ['my-data'],
    };

    const [data1, error1] = validateRenderData(config, validData);
    expect(data1).toEqual(validData);
    expect(error1).toBeUndefined();

    const invalidData = {
      requestId: 'anything',
      style: 'wrongKey',
      data: ['my-data'],
    };

    const [, error2] = validateRenderData(config, invalidData);
    expect(error2).toBeInstanceOf(ValidationError);
  });
});
