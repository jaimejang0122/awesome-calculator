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

function createTodoStore() {
  const todos = [];

  return {
    addTodo(title) {
      const normalizedTitle = typeof title === 'string' ? title.trim() : '';
      if (normalizedTitle === '') {
        throw new TypeError('제목은 비어 있을 수 없습니다.');
      }

      const todo = {
        id: randomUUID(),
        title: normalizedTitle,
        completed: false,
      };
      todos.push(todo);
      return copyTodo(todo);
    },
    listTodos(completed) {
      return todos
        .filter((todo) => completed === undefined || todo.completed === completed)
        .map(copyTodo);
    },
    getTodo(id) {
      return copyTodo(requireTodo(todos, id));
    },
    updateTodo(id, title) {
      const todo = requireTodo(todos, id);
      const normalizedTitle = typeof title === 'string' ? title.trim() : '';
      if (normalizedTitle === '') {
        throw new TypeError('제목은 비어 있을 수 없습니다.');
      }

      todo.title = normalizedTitle;
      return copyTodo(todo);
    },
  };
}

module.exports = { createTodoStore };
