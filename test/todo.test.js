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

  describe('할 일 목록 조회', () => {
    test('완료 여부에 따라 목록을 필터링한다', () => {
      todoStore.addTodo('첫 번째 할 일');
      todoStore.addTodo('두 번째 할 일');

      expect(todoStore.listTodos()).toHaveLength(2);
      expect(todoStore.listTodos(false).map((todo) => todo.title)).toEqual([
        '첫 번째 할 일',
        '두 번째 할 일',
      ]);
      expect(todoStore.listTodos(true)).toEqual([]);
    });
  });

  describe('할 일 단건 조회', () => {
    test('식별자로 할 일을 조회하고 없으면 오류를 낸다', () => {
      const todo = todoStore.addTodo('조회할 할 일');

      expect(todoStore.getTodo(todo.id)).toEqual(todo);
      expect(() => todoStore.getTodo('없는-식별자')).toThrow('할 일을 찾을 수 없습니다.');
    });
  });

  describe('할 일 제목 수정', () => {
    test('식별자로 할 일 제목을 수정한다', () => {
      const todo = todoStore.addTodo('수정 전 제목');

      expect(todoStore.updateTodo(todo.id, '수정 후 제목')).toMatchObject({
        ...todo,
        title: '수정 후 제목',
      });
      expect(todoStore.getTodo(todo.id).title).toBe('수정 후 제목');
    });
  });

  describe('할 일 완료 상태 전환', () => {
    test('완료와 미완료 상태를 번갈아 바꾸고 목록 필터에 반영한다', () => {
      const todo = todoStore.addTodo('완료 상태를 바꿀 할 일');

      expect(todoStore.toggleTodo(todo.id).completed).toBe(true);
      expect(todoStore.listTodos(true)).toHaveLength(1);
      expect(todoStore.listTodos(false)).toHaveLength(0);
      expect(todoStore.toggleTodo(todo.id).completed).toBe(false);
      expect(todoStore.listTodos(false)).toHaveLength(1);
    });
  });

  describe('할 일 삭제', () => {
    test('식별자로 할 일을 삭제한다', () => {
      const todo = todoStore.addTodo('삭제할 할 일');

      expect(todoStore.deleteTodo(todo.id)).toEqual(todo);
      expect(todoStore.listTodos()).toEqual([]);
      expect(() => todoStore.getTodo(todo.id)).toThrow('할 일을 찾을 수 없습니다.');
    });
  });
});
