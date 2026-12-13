const { createTodoStore } = require('../todo');

describe('Todo 메모리 저장소', () => {
  let todoStore;

  beforeEach(() => {
    todoStore = createTodoStore();
  });

  describe('할 일 추가', () => {
    test('제목을 가진 새 할 일을 저장한다', () => {
      const todo = todoStore.addTodo('테스트 할 일');

      expect(todo).toMatchObject({
        title: '테스트 할 일',
        completed: false,
      });
      expect(todo.id).toEqual(expect.any(String));
    });

    test('빈 제목을 거부한다', () => {
      expect(() => todoStore.addTodo('   ')).toThrow('제목은 비어 있을 수 없습니다.');
    });
  });
});
