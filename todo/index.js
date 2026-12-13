const { randomUUID } = require('node:crypto');

function createTodoStore() {
  const todos = [];

  return {
    addTodo(title) {
      if (typeof title !== 'string' || title.trim() === '') {
        throw new TypeError('제목은 비어 있을 수 없습니다.');
      }

      const todo = {
        id: randomUUID(),
        title: title.trim(),
        completed: false,
      };
      todos.push(todo);
      return { ...todo };
    },
  };
}

module.exports = { createTodoStore };
