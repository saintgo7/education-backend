# 백엔드 교육 저장소 (Backend Education Repository)

> 프로덕션 수준의 백엔드 기술 스택을 학습하기 위한 종합 저장소

## 📚 프로젝트 개요

이 저장소는 현대적인 백엔드 개발에 필요한 다양한 기술 스택과 아키텍처 패턴을 학습하기 위한 교육용 프로젝트입니다. 각 구현은 블로그/아티클 플랫폼을 주제로 하며, 프로덕션 환경에서 필요한 모든 기능을 포함합니다.

## 🎯 학습 목표

- RESTful API, GraphQL, gRPC 등 다양한 API 아키텍처 이해
- 여러 프로그래밍 언어와 프레임워크의 특성 비교
- 인증/인가, 캐싱, 메시지 큐 등 실무 필수 기능 구현
- 테스트, CI/CD, 모니터링 등 DevOps 실무 경험
- 마이크로서비스 및 서버리스 아키텍처 이해

## 🏗️ 프로젝트 구조

```
education-backend/
├── 01-nodejs-express-api/      # Node.js + Express + MongoDB
├── 02-fastapi-python/           # Python + FastAPI + PostgreSQL
├── 03-spring-boot-java/         # Java + Spring Boot + MySQL
├── 04-golang-gin/               # Go + Gin + PostgreSQL
├── 05-rust-actix/               # Rust + Actix + PostgreSQL
├── 06-graphql-server/           # GraphQL + Apollo Server
├── 07-grpc-microservices/       # gRPC 마이크로서비스
├── 08-websocket-realtime/       # WebSocket + Socket.io
├── 09-message-queue/            # RabbitMQ + Kafka
└── 10-serverless-functions/     # AWS Lambda + Vercel
```

## 🚀 구현 목록

### 1. Node.js Express API
**기술 스택**: Node.js, Express, MongoDB, JWT, Redis

**주요 기능**:
- RESTful API 설계 및 구현
- JWT 기반 인증/인가
- MongoDB 스키마 설계 및 최적화
- Redis 캐싱 전략
- Rate limiting 및 보안 미들웨어
- 파일 업로드 (이미지 처리)
- 전문 검색 (Full-text search)

**학습 포인트**: Node.js 비동기 프로그래밍, Express 미들웨어 체계, NoSQL 데이터 모델링

---

### 2. FastAPI Python
**기술 스택**: Python, FastAPI, PostgreSQL, SQLAlchemy, Alembic, Redis

**주요 기능**:
- 자동 API 문서 생성 (Swagger/OpenAPI)
- Pydantic 데이터 검증
- SQLAlchemy ORM 및 관계 설정
- Alembic 마이그레이션
- Async/Await 비동기 처리
- Background tasks
- Redis 캐싱 및 세션 관리

**학습 포인트**: Python 타입 힌팅, FastAPI의 의존성 주입, SQLAlchemy 고급 쿼리

---

### 3. Spring Boot Java
**기술 스택**: Java, Spring Boot, MySQL, JPA, Spring Security

**주요 기능**:
- Spring Boot 자동 구성
- Spring Data JPA 리포지토리
- Spring Security 인증/인가
- @Transactional 트랜잭션 관리
- AOP (Aspect-Oriented Programming)
- 예외 처리 및 검증
- Actuator 모니터링

**학습 포인트**: 스프링 생태계, 의존성 주입, JPA 엔티티 관계, 엔터프라이즈 패턴

---

### 4. Golang Gin API
**기술 스택**: Go, Gin, PostgreSQL, GORM, JWT

**주요 기능**:
- 고성능 HTTP 라우팅
- GORM ORM 활용
- Go 루틴을 활용한 동시성 처리
- 커스텀 미들웨어 구현
- 구조체 기반 데이터 검증
- 컨텍스트 관리
- 바이너리 배포

**학습 포인트**: Go 언어 특성, 동시성 패턴, 인터페이스 설계, 성능 최적화

---

### 5. Rust Actix Web
**기술 스택**: Rust, Actix-web, PostgreSQL, Diesel

**주요 기능**:
- 메모리 안전성 보장
- Actix Actor 모델
- Diesel ORM 타입 세이프 쿼리
- 소유권 시스템 활용
- 제로 비용 추상화
- 에러 핸들링 (Result, Option)
- 컴파일 타임 검증

**학습 포인트**: Rust 언어 기초, 소유권과 빌림, 트레이트 시스템, 안전한 동시성

---

### 6. GraphQL Server
**기술 스택**: Node.js, Apollo Server, TypeScript, DataLoader, PostgreSQL

**주요 기능**:
- GraphQL 스키마 설계
- Query, Mutation, Subscription
- DataLoader를 통한 N+1 문제 해결
- 인증 컨텍스트
- 에러 핸들링
- 쿼리 복잡도 제한
- GraphQL Playground

**학습 포인트**: GraphQL vs REST, 스키마 우선 개발, 리졸버 체인, 캐싱 전략

---

### 7. gRPC Microservices
**기술 스택**: gRPC, Protocol Buffers, Go/Node.js/Python

**주요 기능**:
- .proto 파일 정의
- 코드 자동 생성
- 단방향/양방향 스트리밍
- 서비스 간 통신
- 로드 밸런싱
- Health checking
- Interceptors (미들웨어)

**학습 포인트**: 마이크로서비스 아키텍처, RPC vs REST, Protocol Buffers, 서비스 메시

---

### 8. WebSocket Real-time
**기술 스택**: Node.js, Socket.io, Redis (Pub/Sub), MongoDB

**주요 기능**:
- 실시간 채팅 시스템
- Room 관리
- 이벤트 기반 통신
- Redis Pub/Sub 확장
- 연결 상태 관리
- 재연결 로직
- 메시지 히스토리

**학습 포인트**: WebSocket 프로토콜, 실시간 통신 패턴, 수평 확장 전략

---

### 9. Message Queue
**기술 스택**: RabbitMQ, Kafka, Node.js/Python

**주요 기능**:
- RabbitMQ: Work Queues, Pub/Sub, RPC 패턴
- Kafka: Topics, Partitions, Consumer Groups
- 이메일 발송 큐
- 이미지 처리 작업
- 데드 레터 큐
- 재시도 로직
- 모니터링

**학습 포인트**: 메시지 큐 아키텍처, 비동기 처리, 이벤트 드리븐 설계, 확장성

---

### 10. Serverless Functions
**기술 스택**: AWS Lambda, Vercel Functions, API Gateway, DynamoDB

**주요 기능**:
- Lambda 함수 구현
- API Gateway 통합
- DynamoDB 데이터 저장
- S3 이벤트 트리거
- 환경 변수 관리
- Cold start 최적화
- 비용 최적화 전략

**학습 포인트**: 서버리스 아키텍처, FaaS 패턴, 클라우드 서비스 통합

---

## 🎨 공통 기능

모든 구현은 다음 기능을 포함합니다:

### 인증 및 보안
- 사용자 회원가입/로그인
- JWT 또는 세션 기반 인증
- 역할 기반 접근 제어 (RBAC)
- 비밀번호 해싱 (bcrypt/argon2)
- CORS 설정
- Rate limiting
- XSS, CSRF 방어

### 핵심 기능
- **사용자**: 프로필, 권한 관리
- **게시글**: CRUD, 검색, 필터링, 페이지네이션
- **댓글**: 중첩 댓글, 좋아요
- **카테고리/태그**: 분류 시스템
- **파일 업로드**: 이미지, 파일 관리
- **알림**: 실시간 알림 시스템

### 데이터베이스
- 마이그레이션 시스템
- 시더 데이터
- 인덱싱 전략
- 관계 설정 (1:N, N:M)
- 트랜잭션 처리

### 테스트
- 단위 테스트 (Unit Tests)
- 통합 테스트 (Integration Tests)
- E2E 테스트
- 테스트 커버리지 90% 이상

### DevOps
- Docker Compose 개발 환경
- GitHub Actions CI/CD
- 환경 변수 관리
- 로깅 (Winston, Logrus, etc.)
- 모니터링 (Prometheus, Grafana)
- Health check 엔드포인트

### 문서화
- API 문서 (Swagger/OpenAPI)
- 아키텍처 다이어그램
- 데이터베이스 ERD
- Postman/Insomnia 컬렉션
- 한글 README

---

## 🛠️ 시작하기

### 전제 조건
```bash
# Docker & Docker Compose
docker --version
docker-compose --version

# 각 프로젝트별 언어 런타임
node --version    # Node.js 18+
python --version  # Python 3.11+
java --version    # Java 17+
go version        # Go 1.21+
rustc --version   # Rust 1.75+
```

### 실행 방법

각 프로젝트는 독립적으로 실행할 수 있습니다:

```bash
# 예시: Node.js Express API
cd 01-nodejs-express-api
docker-compose up -d
npm install
npm run migrate
npm run seed
npm run dev
```

자세한 실행 방법은 각 프로젝트의 README를 참조하세요.

---

## 📖 학습 경로 추천

### 초급 개발자
1. **01-nodejs-express-api** - JavaScript 기반, 진입 장벽 낮음
2. **02-fastapi-python** - Python 기반, 빠른 개발
3. **08-websocket-realtime** - 실시간 통신 경험

### 중급 개발자
4. **03-spring-boot-java** - 엔터프라이즈 패턴
5. **04-golang-gin** - 고성능 API
6. **06-graphql-server** - 최신 API 트렌드

### 고급 개발자
7. **05-rust-actix** - 시스템 프로그래밍
8. **07-grpc-microservices** - 마이크로서비스 아키텍처
9. **09-message-queue** - 분산 시스템
10. **10-serverless-functions** - 클라우드 네이티브

---

## 🔍 기술 스택 비교

| 프로젝트 | 언어 | 프레임워크 | 데이터베이스 | 특징 |
|---------|------|-----------|-------------|------|
| nodejs-express | JavaScript | Express | MongoDB | 빠른 개발, 대규모 생태계 |
| fastapi-python | Python | FastAPI | PostgreSQL | 자동 문서화, 타입 안정성 |
| spring-boot-java | Java | Spring Boot | MySQL | 엔터프라이즈급, 풍부한 기능 |
| golang-gin | Go | Gin | PostgreSQL | 고성능, 동시성 처리 |
| rust-actix | Rust | Actix-web | PostgreSQL | 메모리 안전, 최고 성능 |
| graphql-server | TypeScript | Apollo | PostgreSQL | 유연한 쿼리, 타입 시스템 |
| grpc-microservices | Multi | gRPC | Various | 고효율 통신, 다중 언어 |
| websocket-realtime | JavaScript | Socket.io | MongoDB | 실시간 통신 |
| message-queue | Multi | RabbitMQ/Kafka | Various | 비동기 처리, 확장성 |
| serverless | Multi | AWS Lambda | DynamoDB | 서버리스, 자동 스케일링 |

---

## 🤝 기여 방법

이 프로젝트는 교육 목적으로 제작되었습니다. 개선 사항이나 제안이 있다면:

1. Fork this repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 라이선스

이 프로젝트는 MIT 라이선스를 따릅니다. 자세한 내용은 [LICENSE](LICENSE) 파일을 참조하세요.

---

## 📞 문의

질문이나 피드백이 있다면 Issue를 생성해주세요.

---

## 🙏 감사의 말

이 프로젝트는 다양한 오픈소스 프로젝트와 커뮤니티의 도움으로 만들어졌습니다.

---

**Happy Learning! 즐거운 학습 되세요! 🚀**
