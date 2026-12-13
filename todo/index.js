const { randomUUID } = require('node:crypto');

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
      return { ...todo };
    },
  };
}

module.exports = { createTodoStore };
