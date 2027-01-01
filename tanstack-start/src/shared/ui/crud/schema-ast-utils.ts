import { Effect, Exit, Schema, type SchemaAST } from 'effect'

export interface RepresentationMeta {
  id?: string
  payload?: Record<string, unknown> | null
}

export interface UnwrappedAst {
  ast: SchemaAST.AST
  required: boolean
  nullable: boolean
  defaultValue: unknown
  description?: string
  format?: string
  checks: readonly SchemaAST.Check<unknown>[]
}

export function getAnnotationsRecord(ast: SchemaAST.AST): Record<string, unknown> | undefined {
  return ast.annotations as Record<string, unknown> | undefined
}

export function getRepresentation(
  annotations: Record<string, unknown> | undefined,
): RepresentationMeta | undefined {
  const rep = annotations?.representation
  if (rep && typeof rep === 'object') {
    return rep as RepresentationMeta
  }
  return undefined
}

function tryExtractDecodingDefault(ast: SchemaAST.AST): { found: boolean; value: unknown } {
  const annotations = getAnnotationsRecord(ast)
  if (annotations && 'default' in annotations && annotations.default !== undefined) {
    return { found: true, value: annotations.default }
  }

  if (ast.context?.constructorDefault) {
    const exit = Effect.runSyncExit(ast.context.constructorDefault)
    if (Exit.isSuccess(exit) && exit.value !== undefined) {
      return { found: true, value: exit.value }
    }
  }

  if (ast.encoding && ast.encoding.length > 0) {
    try {
      const schema = Schema.make(ast) as Schema.Decoder<unknown, never>
      const exit = Schema.decodeUnknownExit(schema)(undefined)
      if (Exit.isSuccess(exit) && exit.value !== undefined) {
        return { found: true, value: exit.value }
      }
    } catch {
      // Ignore if decoding undefined requires services or throws.
    }
  }

  return { found: false, value: undefined }
}

export function unwrapAst(rawAst: SchemaAST.AST): UnwrappedAst {
  let current = rawAst
  let optional = Boolean(current.context?.isOptional)
  let nullable = false
  let defaultValue: unknown = undefined
  let description: string | undefined
  let format: string | undefined
  const checks: SchemaAST.Check<unknown>[] = []

  for (let depth = 0; depth < 10; depth += 1) {
    const annotations = getAnnotationsRecord(current)
    const contextAnnotations = current.context?.annotations as Record<string, unknown> | undefined

    if (!description) {
      if (typeof annotations?.description === 'string') {
        description = annotations.description
      } else if (typeof contextAnnotations?.description === 'string') {
        description = contextAnnotations.description
      }
    }

    if (!format && typeof annotations?.format === 'string') {
      format = annotations.format
    }

    if (current.context?.isOptional) {
      optional = true
    }

    if (defaultValue === undefined) {
      const extracted = tryExtractDecodingDefault(current)
      if (extracted.found) {
        defaultValue = extracted.value
        optional = true
      }
    }

    if (current.checks) {
      for (const check of current.checks) {
        checks.push(check)
      }
    }

    if (current._tag === 'Suspend') {
      current = current.thunk()
      continue
    }

    if (current._tag === 'Union') {
      const hasUndefined = current.types.some((t) => t._tag === 'Undefined')
      const hasNull = current.types.some((t) => t._tag === 'Null')
      if (hasUndefined || hasNull) {
        if (hasUndefined) {
          optional = true
        }
        if (hasNull) {
          nullable = true
        }
        const remaining = current.types.filter((t) => t._tag !== 'Undefined' && t._tag !== 'Null')
        if (remaining.length === 1 && remaining[0]) {
          current = remaining[0]
          continue
        }
      }
    }

    break
  }

  return {
    ast: current,
    required: !optional && !nullable,
    nullable,
    defaultValue,
    description,
    format,
    checks,
  }
}

export function isDateAst(ast: SchemaAST.AST): boolean {
  if (ast._tag !== 'Declaration') {
    return false
  }
  const annotations = getAnnotationsRecord(ast)
  const rep = getRepresentation(annotations)
  return rep?.id === 'effect/schema/Date' || annotations?.identifier === 'Date'
}

export function isFileAst(ast: SchemaAST.AST): boolean {
  if (ast._tag !== 'Declaration') {
    return false
  }
  const annotations = getAnnotationsRecord(ast)
  return annotations?.identifier === 'File'
}

export function isLiteralUnion(ast: SchemaAST.AST): ast is SchemaAST.Union<SchemaAST.Literal> {
  return (
    ast._tag === 'Union' &&
    ast.types.length > 0 &&
    ast.types.every((member) => member._tag === 'Literal')
  )
}

export function isRecordAst(ast: SchemaAST.AST): boolean {
  return (
    ast._tag === 'Objects' && ast.propertySignatures.length === 0 && ast.indexSignatures.length > 0
  )
}

export function isDateRangeAst(ast: SchemaAST.AST): boolean {
  if (ast._tag !== 'Objects' || ast.propertySignatures.length !== 2) {
    return false
  }
  const fromProp = ast.propertySignatures.find((p) => p.name === 'from')
  const toProp = ast.propertySignatures.find((p) => p.name === 'to')
  if (!fromProp || !toProp) {
    return false
  }
  return isDateAst(unwrapAst(fromProp.type).ast) && isDateAst(unwrapAst(toProp.type).ast)
}

export function getArrayElementAst(ast: SchemaAST.Arrays): SchemaAST.AST | undefined {
  return ast.rest[0] ?? ast.elements[0]
}

export function extractDiscriminatedUnion(ast: SchemaAST.AST): {
  discriminator: string
  branches: ReadonlyArray<{ value: string; restProperties: readonly SchemaAST.PropertySignature[] }>
} | null {
  if (ast._tag !== 'Union' || ast.types.length === 0) {
    return null
  }
  const objectBranches: SchemaAST.Objects[] = []
  for (const member of ast.types) {
    const unwrapped = unwrapAst(member).ast
    if (unwrapped._tag !== 'Objects' || unwrapped.propertySignatures.length === 0) {
      return null
    }
    objectBranches.push(unwrapped)
  }

  const firstBranch = objectBranches[0]
  if (!firstBranch) {
    return null
  }

  for (const candidateProp of firstBranch.propertySignatures) {
    if (typeof candidateProp.name !== 'string') {
      continue
    }
    const propName = candidateProp.name
    const seenValues = new Set<string>()
    const branches: Array<{
      value: string
      restProperties: readonly SchemaAST.PropertySignature[]
    }> = []
    let valid = true

    for (const branch of objectBranches) {
      const prop = branch.propertySignatures.find((p) => p.name === propName)
      if (!prop) {
        valid = false
        break
      }
      const propAst = unwrapAst(prop.type).ast
      if (propAst._tag !== 'Literal' || typeof propAst.literal !== 'string') {
        valid = false
        break
      }
      if (seenValues.has(propAst.literal)) {
        valid = false
        break
      }
      seenValues.add(propAst.literal)
      branches.push({
        value: propAst.literal,
        restProperties: branch.propertySignatures.filter((p) => p.name !== propName),
      })
    }

    if (valid && branches.length === objectBranches.length) {
      return { discriminator: propName, branches }
    }
  }

  return null
}
