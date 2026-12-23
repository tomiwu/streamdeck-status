import { type Node, type SourceFile, SyntaxKind } from "ts-morph";
import type { Range } from "./position.js";

/** One function-like code unit with its cyclomatic complexity. */
export interface FunctionUnit extends Range {
  name: string;
  complexity: number;
}

const FUNCTION_KINDS: ReadonlySet<SyntaxKind> = new Set([
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.FunctionExpression,
  SyntaxKind.ArrowFunction,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.Constructor,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor,
]);

const BRANCH_KINDS: ReadonlySet<SyntaxKind> = new Set([
  SyntaxKind.IfStatement,
  SyntaxKind.ForStatement,
  SyntaxKind.ForInStatement,
  SyntaxKind.ForOfStatement,
  SyntaxKind.WhileStatement,
  SyntaxKind.DoStatement,
  SyntaxKind.CaseClause,
  SyntaxKind.CatchClause,
  SyntaxKind.ConditionalExpression,
]);

const LOGICAL_OPERATORS: ReadonlySet<SyntaxKind> = new Set([
  SyntaxKind.AmpersandAmpersandToken,
  SyntaxKind.BarBarToken,
  SyntaxKind.QuestionQuestionToken,
  SyntaxKind.AmpersandAmpersandEqualsToken,
  SyntaxKind.BarBarEqualsToken,
  SyntaxKind.QuestionQuestionEqualsToken,
]);

function isFunctionNode(node: Node): boolean {
  return FUNCTION_KINDS.has(node.getKind());
}

/** Number of extra paths that this node adds (0 or 1). */
function branchWeight(node: Node): number {
  if (BRANCH_KINDS.has(node.getKind())) return 1;
  if (node.isKind(SyntaxKind.BinaryExpression)) {
    return LOGICAL_OPERATORS.has(node.getOperatorToken().getKind()) ? 1 : 0;
  }
  return 0;
}

/** Cyclomatic complexity of one function. Nested functions count as their own unit. */
export function cyclomaticComplexity(fn: Node): number {
  let complexity = 1;
  fn.forEachDescendant((node, traversal) => {
    if (isFunctionNode(node)) {
      traversal.skip();
      return;
    }
    complexity += branchWeight(node);
  });
  return complexity;
}

function unitName(fn: Node): string {
  const own = fn.asKind(SyntaxKind.FunctionDeclaration)?.getName();
  const method = fn.asKind(SyntaxKind.MethodDeclaration)?.getName();
  const variable = fn.getParentIfKind(SyntaxKind.VariableDeclaration)?.getName();
  return own ?? method ?? variable ?? "<anonymous>";
}

function toRange(fn: Node): Range {
  const file = fn.getSourceFile();
  const start = file.getLineAndColumnAtPos(fn.getStart());
  const end = file.getLineAndColumnAtPos(fn.getEnd());
  return {
    start: { line: start.line, column: start.column - 1 },
    end: { line: end.line, column: end.column - 1 },
  };
}

/** List every function-like unit in a source file. */
export function findFunctionUnits(file: SourceFile): FunctionUnit[] {
  return file
    .getDescendants()
    .filter(isFunctionNode)
    .map((fn) => ({
      name: unitName(fn),
      complexity: cyclomaticComplexity(fn),
      ...toRange(fn),
    }));
}
