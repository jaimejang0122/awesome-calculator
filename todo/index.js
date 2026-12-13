const { randomUUID } = require('node:crypto');

function copyTodo(todo) {
  return { ...todo };
}

function requireTodo(todos, id) {
  const todo = todos.find((item) => item.id === id);
  if (!todo) {
    throw new Error('할 일을 찾을 수 없습니다.');
  }
  return todo;
}

function normalizeTitle(title) {
  const normalizedTitle = typeof title === 'string' ? title.trim() : '';
  if (normalizedTitle === '') {
    throw new TypeError('제목은 비어 있을 수 없습니다.');
  }
  return normalizedTitle;
}

function matchesCompletionFilter(todo, completed) {
  return completed === undefined || todo.completed === completed;
}

function createTodoStore() {
  const todos = [];

  return {
    addTodo(title) {
      const todo = {
        id: randomUUID(),
        title: normalizeTitle(title),
        completed: false,
      };
      todos.push(todo);
      return copyTodo(todo);
    },
    listTodos(completed) {
      return todos
        .filter((todo) => matchesCompletionFilter(todo, completed))
        .map(copyTodo);
    },
    getTodo(id) {
      return copyTodo(requireTodo(todos, id));
    },
    updateTodo(id, title) {
      const todo = requireTodo(todos, id);
      todo.title = normalizeTitle(title);
      return copyTodo(todo);
    },
    toggleTodo(id) {
      const todo = requireTodo(todos, id);
      todo.completed = !todo.completed;
      return copyTodo(todo);
    },
    deleteTodo(id) {
      const todo = requireTodo(todos, id);
      todos.splice(todos.indexOf(todo), 1);
      return copyTodo(todo);
    },
  };
}

module.exports = { createTodoStore };
