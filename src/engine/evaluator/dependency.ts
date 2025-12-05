import { CellId, Cell, ASTNode } from '../../types';

/**
 * Extract all cell dependencies from an AST
 */
export function extractDependencies(ast: ASTNode): CellId[] {
  const deps = new Set<CellId>();

  function walk(node: ASTNode): void {
    switch (node.type) {
      case 'cell':
        deps.add(node.id);
        break;
      case 'range':
        node.cells.forEach((id) => deps.add(id));
        break;
      case 'binary':
        walk(node.left);
        walk(node.right);
        break;
      case 'unary':
        walk(node.operand);
        break;
      case 'function':
        node.args.forEach(walk);
        break;
      // number, string: no dependencies
    }
  }

  walk(ast);
  return Array.from(deps);
}

/**
 * Build adjacency list for dependency graph
 * Returns a map from cell ID to the cells it depends on
 */
export function buildDependencyGraph(
  cells: Record<CellId, Cell>
): Map<CellId, CellId[]> {
  const graph = new Map<CellId, CellId[]>();

  for (const [id, cell] of Object.entries(cells)) {
    graph.set(id, cell.dependencies);
  }

  return graph;
}

/**
 * Topological sort with cycle detection using Kahn's algorithm
 * Returns cells in evaluation order (dependencies first)
 */
export function topologicalSort(cells: Record<CellId, Cell>): {
  order: CellId[];
  hasCycle: boolean;
  cycleNodes?: CellId[];
} {
  // Build reverse dependency graph (who depends on whom)
  const dependents = new Map<CellId, Set<CellId>>();
  const inDegree = new Map<CellId, number>();

  // Initialize
  for (const id of Object.keys(cells)) {
    dependents.set(id, new Set());
    inDegree.set(id, 0);
  }

  // Build graph
  for (const [id, cell] of Object.entries(cells)) {
    for (const dep of cell.dependencies) {
      // Only count dependencies that exist in our cell set
      if (dependents.has(dep)) {
        dependents.get(dep)!.add(id);
        inDegree.set(id, (inDegree.get(id) || 0) + 1);
      }
    }
  }

  // Find all cells with no dependencies (in-degree 0)
  const queue: CellId[] = [];
  for (const [id, degree] of inDegree.entries()) {
    if (degree === 0) {
      queue.push(id);
    }
  }

  const result: CellId[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    result.push(current);

    // For each cell that depends on current
    for (const dependent of dependents.get(current) || []) {
      const newDegree = (inDegree.get(dependent) || 0) - 1;
      inDegree.set(dependent, newDegree);

      if (newDegree === 0) {
        queue.push(dependent);
      }
    }
  }

  // If we didn't process all cells, there's a cycle
  if (result.length !== Object.keys(cells).length) {
    // Find cells involved in cycle (those with remaining in-degree > 0)
    const cycleNodes: CellId[] = [];
    for (const [id, degree] of inDegree.entries()) {
      if (degree > 0) {
        cycleNodes.push(id);
      }
    }
    return { order: result, hasCycle: true, cycleNodes };
  }

  return { order: result, hasCycle: false };
}

/**
 * Get all cells that need to be re-evaluated when a cell changes
 * Returns cells in evaluation order
 */
export function getDependentCells(
  changedCell: CellId,
  cells: Record<CellId, Cell>
): CellId[] {
  const visited = new Set<CellId>();
  const result: CellId[] = [];

  function visit(id: CellId): void {
    if (visited.has(id)) return;
    visited.add(id);

    // Find all cells that depend on this one
    for (const [otherId, cell] of Object.entries(cells)) {
      if (cell.dependencies.includes(id)) {
        visit(otherId);
      }
    }

    result.push(id);
  }

  // Start with cells that depend on the changed cell
  for (const [id, cell] of Object.entries(cells)) {
    if (cell.dependencies.includes(changedCell)) {
      visit(id);
    }
  }

  return result;
}
