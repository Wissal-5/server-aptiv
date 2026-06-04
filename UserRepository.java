package backend2.demo.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import backend2.demo.entity.User;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    Optional<User> findByEmail(String email);
    Optional<User> findByRole(String role);
}
