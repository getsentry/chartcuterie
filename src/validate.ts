import Joi from 'joi';
import { types } from 'node:util';

import { ConfigService } from './config';
import { ChartcuterieConfig, RenderData } from './types';

const renderType = Joi.object({
  key: Joi.string().description('The lookup key used by render requests').required(),

  height: Joi.number()
    .description('The height of the rendered chart, in pixels')
    .required(),

  width: Joi.number()
    .description('The width of the rendered chart, in pixels')
    .required(),

  getOption: Joi.function()
    .description('Transforms a series into a valid Echarts option object')
    .required(),

  devicePixelRatio: Joi.number()
    .integer()
    .min(1)
    .description('How many image pixels to draw for each pixel of width and height'),
});

const renderConfigSchema = Joi.object().pattern(Joi.string(), renderType);

const configSchema = Joi.object({
  renderConfig: renderConfigSchema,
  init: Joi.function(),
  version: Joi.string().description('Version of the configuration module').required(),
});

/**
 * Since renderConfig is a Map, we must convert it to a plain JS object for validation
 */
function convertRenderConfigToObject(config: any) {
  if (!types.isMap(config?.renderConfig)) {
    return config;
  }

  return { ...config, renderConfig: Object.fromEntries(config.renderConfig) };
}

/**
 * Validate a style config object
 */
export function validateConfig(config: any) {
  const configToValidate = convertRenderConfigToObject(config);

  const { error } = configSchema.validate(configToValidate);

  return [config as ChartcuterieConfig, error] as const;
}

/**
 * Validate render data
 */
export function validateRenderData(config: ConfigService, data: any) {
  const renderDataSchema = Joi.object({
    requestId: Joi.string()
      .description('Identifies the rendering request from the client')
      .required(),

    style: Joi.string()
      .description('Indicates what rendering style to use for the chart')
      .valid(...config.renderStyles)
      .required(),
    width: Joi.number().optional(),
    height: Joi.number().optional(),

    data: Joi.any(),
  });

  const { error } = renderDataSchema.validate(data);
  return [data as RenderData, error] as const;
}
