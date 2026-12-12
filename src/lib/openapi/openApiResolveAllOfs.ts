import * as _ from 'lodash';

type SpecObject = { [key: string]: any };
type CustomizerFunction = (objValue: any, srcValue: any) => any;

// set on each component before dereferencing, so a typegen hook can import it where it is used
export const COMPONENT_NAME_TAG = 'x-nodegen-name';

// keys that describe a schema without changing its shape
const ANNOTATION_KEYS = [
  'description',
  'title',
  'readOnly',
  'writeOnly',
  'example',
  'examples',
  'deprecated',
  'externalDocs',
  COMPONENT_NAME_TAG,
];

/**
 * True when the schema has a key, other than an annotation or one of the ignored keys, that changes its shape
 */
export const changesShape = (schema: SpecObject, ignoredKeys: string[]): boolean => {
  return Object.keys(schema).some((key) => !ANNOTATION_KEYS.includes(key) && !ignoredKeys.includes(key));
};

function resolveAllOf (inputSpec: SpecObject): SpecObject {
  if (inputSpec && typeof inputSpec === 'object' && Object.keys(inputSpec).length > 0) {
    if (inputSpec.allOf) {
      const allOf = inputSpec.allOf as SpecObject[];
      delete inputSpec.allOf;

      const merged = allOf.reduce((acc: SpecObject, item: SpecObject) => {
        const resolvedItem = resolveAllOf(item);
        if (resolvedItem.required) {
          acc.required = _.union(acc.required || [], resolvedItem.required);
        }
        return _.mergeWith(acc, resolvedItem, customizer);
      }, {});

      // a merge of several schemas, or one that changes the shape of its member, is a new
      // schema, so it must not take a member's name tag; allOf of one $ref is that component
      if (allOf.length > 1 || changesShape(inputSpec, [])) {
        delete merged[COMPONENT_NAME_TAG];
      }

      inputSpec = _.defaultsDeep(inputSpec, merged);
    }

    Object.keys(inputSpec).forEach((key: string) => {
      inputSpec[key] = resolveAllOf(inputSpec[key]);
    });
  }
  return inputSpec;
}

const customizer: CustomizerFunction = (objValue: any, srcValue: any) => {
  if (_.isArray(objValue)) {
    return _.union(objValue, srcValue);
  }
};

export default (input: SpecObject): SpecObject => {
  return resolveAllOf(input);
};
