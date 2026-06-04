package backend2.demo.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import backend2.demo.entity.LogEntity;

public interface LogRepository extends JpaRepository<LogEntity, Long> {
}
