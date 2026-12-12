import OpenAPIBundler from '@/lib/openapi/OpenAPIBundler';
import openApiResolveAllOfs from '@/lib/openapi/openApiResolveAllOfs';
import SwaggerUtils from '@/lib/helpers/SwaggerUtils';

const TAG = 'x-nodegen-name';
const townRef = {$ref: '#/components/schemas/Town'};
const note = {type: 'object', properties: {note: {type: 'string'}}};

const buildSpec = (tripProperties: any) => ({
  openapi: '3.0.0',
  info: {title: 'tag', version: '1.0.0'},
  paths: {},
  components: {
    schemas: {
      Town: {type: 'object', properties: {id: {type: 'integer'}}},
      Trip: {type: 'object', properties: tripProperties},
    },
  },
});

// tags, dereferences and merges the allOfs in the order OpenAPIBundler.bundle does
const resolveSchemas = async (tripProperties: any) => {
  const tagged = OpenAPIBundler.tagComponentNames(buildSpec(tripProperties));
  const resolved: any = openApiResolveAllOfs(await OpenAPIBundler.dereference(tagged));
  return resolved.components.schemas;
};

it('tags each component schema with its name', async () => {
  const schemas = await resolveSchemas({});

  expect([schemas.Town[TAG], schemas.Trip[TAG]]).toEqual(['Town', 'Trip']);
});

it('does not tag an empty component schema', () => {
  const spec = {openapi: '3.0.0', components: {schemas: {Anything: {}}}};

  expect(OpenAPIBundler.tagComponentNames(spec).components.schemas.Anything).toEqual({});
});

it('leaves a spec without component schemas as it is', () => {
  const spec = {swagger: '2.0', definitions: {Town: {type: 'object'}}};

  expect(OpenAPIBundler.tagComponentNames(spec)).toEqual({swagger: '2.0', definitions: {Town: {type: 'object'}}});
});

it('keeps the tag where a component is used', async () => {
  const {Trip} = await resolveSchemas({departure: townRef});

  expect(Trip.properties.departure[TAG]).toEqual('Town');
});

it('keeps the tag on an allOf of one component', async () => {
  const {Trip} = await resolveSchemas({departure: {allOf: [townRef]}});

  expect(Trip.properties.departure[TAG]).toEqual('Town');
});

it('drops the tag on an allOf that merges a component with more properties', async () => {
  const {Trip} = await resolveSchemas({departure: {allOf: [townRef, note]}});

  expect(Trip.properties.departure[TAG]).toEqual(undefined);
});

it('drops the tag on an allOf of one component next to its own properties', async () => {
  const {Trip} = await resolveSchemas({
    departure: {allOf: [townRef], properties: {note: {type: 'string'}}},
  });

  expect(Trip.properties.departure[TAG]).toEqual(undefined);
});

it('drops the tag on an allOf of one component next to a required list', async () => {
  const {Trip} = await resolveSchemas({departure: {allOf: [townRef], required: ['id']}});

  expect(Trip.properties.departure[TAG]).toEqual(undefined);
});

it('keeps the tag on a $ref next to annotations only', async () => {
  const {Trip} = await resolveSchemas({
    departure: {...townRef, description: 'Where the trip starts', readOnly: true},
  });

  expect(Trip.properties.departure[TAG]).toEqual('Town');
});

it('sets the tag to false on a $ref next to keys that change its shape', async () => {
  const {Trip} = await resolveSchemas({departure: {...townRef, required: ['id']}});

  expect(Trip.properties.departure[TAG]).toEqual(false);
});

it('does not change the Joi validation of a tagged component', async () => {
  const {Trip} = await resolveSchemas({departure: townRef});
  const untagged = {
    type: 'object',
    properties: {departure: {type: 'object', properties: {id: {type: 'integer'}}}},
  };
  const joi = (schema: any) => SwaggerUtils.createJoiValidation('post', {
    parameters: [{name: 'body', in: 'body', required: true, schema}],
  });

  expect(joi(Trip)).toEqual(joi(untagged));
});
