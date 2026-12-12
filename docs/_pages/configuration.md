## .nodegenrc
Every template repository must contain at its root a [.nodegenrc](https://github.com/acr-lfr/generate-it-typescript-server/blob/master/.nodegenrc) file.

The contents are simple but instruct the core of 3 key aspects:
- Which folder contains the http layer, referred to as the nodegen directory: `nodegenDir`
- Which folder contains the mock files, referred to as the nodegen nodegenMockDir
- What type of output the templates create, `client` or `server`
- File helpers: https://github.com/acr-lfr/generate-it-typescript-server/blob/9443ef670705eb6637991bc93cba9ebb619c7233/.nodegenrc#L7


The full interface can be found at [src/interfaces/NodegenRc.ts](https://github.com/acr-lfr/generate-it/blob/master/src/interfaces/NodegenRc.ts)

Minimal example:
```json
{
  "nodegenDir": "src/http",
  "nodegenType": "server"
}
```

More extensive example:
```json
{
  "nodegenDir": "src/http",
  "nodegenMockDir": "src/domains/__mocks__",
  "nodegenType": "server",
  "segmentFirstGrouping": 6,
  "segmentSecondGrouping": 8,
  "ignoreFiles": ["\\.idea", "\\.git", "\\.vscode", "node_modules", "build", "dist"],
  "renderOnlyExt": ".njk",
  "dontPrettify": true,
  "helpers": {
    "stub": {
      "jwtType": "JwtAccess",
      "requestType": "NodegenRequest",
      "requestTypeExtensionPath": "@/interfaces/request.interface"
    },
    "tests": {
      "outDir": "src/domains/__tests__"
    },
    "objectReduceByMapOptions": {
      "allowNullish": true,
      "keepKeys": false,
      "throwErrorOnAlien": false,
      "allowNullishKeys": true
    }
  },
  "joi": {
    "strings": {
      "autoTrim": "opt-out"
    }
  },
  "quickTypeOptions": {
    "prefer-unions": false
  }
}
```

### Other options

| Option        | Type               | Default                                                                | Example                 | Comment                                                                                                                                                                                                                                                        |
|---------------|--------------------|------------------------------------------------------------------------|-------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| ignoreFiles      | string or string[]  | ['\\.idea', '\\.git', '\\.vscode', 'node_modules', 'build', 'dist']    | "ignoreFiles": ["target"] | If specified, ignores files matching the pattern or list (eg binaries, build outputs, etc). Values are parsed as regular expressions                                                                                                                           |
| renderOnlyExt    | string              | '*'     | "renderOnlyExt": ".njk"                                      | If specified, will only render files with the extension provided and simply copy everything else.                                                                                                                                                                                        |
| dontPrettify     | boolean             | false   | "dontPrettify": true                                         | If true, prevents running `prettier` on files after rendering.                                                                                                                                                                                                                           |
| quickTypeOptions | Record<string, any> | {}      | "quickTypeOptions": { "prefer-unions": true }                                              | Specifies additional options for QuickType when converting schemas to types |
| typegen          | string              | ''                                                                     | "./schema-to-typescript.js" | Allows you to specify your own schema to types generator. In case nothing is specified here, the default type generator (QuickType) will be used instead |

The full contents of the nodegenrc file are passed to the templates within the config: [TemplateVariables.ts](https://github.com/acr-lfr/generate-it/blob/master/src/interfaces/TemplateVariables.ts)

### nodegenrc Joi configuration
The nodegenrc `"joi"` section controls the default validation and transformations.

```json
{
  ... // .nodegenrc
  "joi": {
    "strings": {
      "autoTrim": "opt-out"
    }
  },
  ...
}
```

`joi.strings.autoTrim`: Controls how strings are processed before validation. Options are `["off", "opt-out"]`, defaulting to `"off"`.
- `off` means strings received are not trimmed in validation.
- `opt-out` means auto-trim on strings received will be applied, opt out on a specific component with `x-dont-trim`.

If you have `opt-out` set for your api, opt'ing out on a single component is done by adding the `x-dont-trim` option to your schema (a password field is an exmaple of when you don't want to trim) eg:
```yaml
password:
  type: string
  x-dont-trim: true
```

If you only want `trim` input on a few routes, set `joi.strings.autoTrim` to `off` and then add `x-joi-trim: true` to the specific component you want to trim. Please see the "Joi validation & transformation" section in the template functions guide for a full explanation of using any of the Joi API methods.

### TYPEGEN EXAMPLE

**./schema-to-typescript.js:**
```js
module.exports.default = async (
  name,
  schema,
  config
) => {
  const typeString = doSomeMagicToGetTypesFromSchema(schema);

  return {
    outputString: `export type ${name} = ${typeString};\n`
  };
};
```

Each schema in `components.schemas` gets `x-nodegen-name: <name>` before the spec is dereferenced. An empty schema (`{}`) is not tagged, so it stays empty. The tag stays on the schema at every place the component is used, so a typegen can import the component's own type instead of declaring it again in each interface file. A use that changes the component's shape is a new schema and is not tagged with the component's name:
- An `allOf` that merges more than one schema, or that has keys next to it that change the shape (eg `properties` or `required`), has no tag.
- A `$ref` with keys next to it that change the shape gets `x-nodegen-name: false`.

Annotation keys (`description`, `title`, `readOnly`, `writeOnly`, `example`, `examples`, `deprecated`, `externalDocs`) do not change the shape, so a `$ref` or an `allOf` of one `$ref` with only these keys next to it keeps the tag.
